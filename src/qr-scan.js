/**
 * 二维码识别:优先用系统自带能力,不支持时退回 jsQR。
 * 画面只在本机处理,不截屏、不上传。
 */

const MAX_SIDE = 640;
const FRAME_INTERVAL = 260;
let jsQrPromise = null;

export function cameraSupported() {
  return Boolean(navigator.mediaDevices?.getUserMedia);
}

async function loadJsQr() {
  if (!jsQrPromise) {
    jsQrPromise = import('jsqr').then((module) => module.default || module);
  }
  return jsQrPromise;
}

/** 空闲时先把识别组件取回来,免得第一次在工地断网扫码时还要下载。 */
export function preloadQrDecoder() {
  if ('BarcodeDetector' in window) return;
  loadJsQr().catch(() => {});
}

async function makeDetector() {
  if (!('BarcodeDetector' in window)) return null;
  try {
    const formats = await window.BarcodeDetector.getSupportedFormats?.();
    if (formats && !formats.includes('qr_code')) return null;
    return new window.BarcodeDetector({ formats: ['qr_code'] });
  } catch (error) {
    return null;
  }
}

function readCanvas(source, width, height) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

export async function startQrScan({ video, onCode, onError }) {
  let stopped = false;
  let timer = 0;
  let stream = null;
  let detector = null;
  let jsQr = null;

  const stop = () => {
    stopped = true;
    if (timer) {
      window.clearTimeout(timer);
      timer = 0;
    }
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    try {
      video.pause();
    } catch (error) {}
    video.srcObject = null;
  };

  if (!cameraSupported()) {
    onError?.('这台设备不能打开摄像头。可以从相册选一张二维码图片。');
    return { stop };
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
    if (stopped) {
      stop();
      return { stop };
    }
    video.srcObject = stream;
    video.setAttribute('playsinline', '');
    video.muted = true;
    await video.play();
  } catch (error) {
    stop();
    let message = '摄像头没打开。可以检查权限，或从相册选一张二维码图片。';
    if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
      message = '没有拿到摄像头权限。到浏览器设置里允许后重试，或从相册选一张二维码图片。';
    } else if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') {
      message = '这台设备没有可用的摄像头。可以从相册选一张二维码图片。';
    } else if (error?.name === 'NotReadableError') {
      message = '摄像头被别的应用占用了，关掉其他相机应用再试。';
    }
    onError?.(message);
    return { stop };
  }

  detector = await makeDetector();
  if (!detector) {
    try {
      jsQr = await loadJsQr();
    } catch (error) {
      stop();
      onError?.('二维码识别组件没有加载成功，检查网络后重试。');
      return { stop };
    }
  }

  const tick = async () => {
    if (stopped) return;
    if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
      try {
        let text = '';
        if (detector) {
          const codes = await detector.detect(video);
          text = codes?.[0]?.rawValue || '';
        } else if (jsQr) {
          const image = readCanvas(video, video.videoWidth, video.videoHeight);
          const result = jsQr(image.data, image.width, image.height, {
            inversionAttempts: 'dontInvert',
          });
          text = result?.data || '';
        }
        if (text) {
          onCode?.(text);
          return;
        }
      } catch (error) {
        // 单帧识别失败不打断,下一帧再试
      }
    }
    if (!stopped) timer = window.setTimeout(tick, FRAME_INTERVAL);
  };

  timer = window.setTimeout(tick, 320);
  return { stop };
}

export async function scanImageFile(file) {
  if (!file) throw new Error('没有选图片。');
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('这张图片打不开，换一张试试。'));
      element.src = url;
    });
    const detector = await makeDetector();
    if (detector) {
      try {
        const codes = await detector.detect(image);
        const text = codes?.[0]?.rawValue || '';
        if (text) return text;
      } catch (error) {}
    }
    const jsQr = await loadJsQr();
    const imageData = readCanvas(image, image.naturalWidth, image.naturalHeight);
    const result = jsQr(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'attemptBoth',
    });
    if (result?.data) return result.data;
    throw new Error('这张图片里没有认出二维码。换一张清楚一点的，或直接用摄像头扫。');
  } finally {
    URL.revokeObjectURL(url);
  }
}
