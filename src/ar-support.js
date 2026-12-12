/**
 * AR 能力检测:只回答“这台手机大概能用什么”,不保证现场效果。
 * 所有检测都带超时,浏览器或系统卡住时按“不支持”处理,不让页面一直转圈。
 */

function withTimeout(promise, ms, reason) {
  let timer = 0;
  const timeout = new Promise((resolve, reject) => {
    timer = window.setTimeout(() => reject(new Error(reason)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => window.clearTimeout(timer));
}

function cameraErrorReason(error) {
  const name = error?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return '摄像头权限被拒绝。到浏览器设置里允许摄像头，或改用“从相册选二维码图片”。';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return '没有找到可用的摄像头。可以改用相册里的二维码图片。';
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return '摄像头被别的应用占用了。关掉相机或其他扫码应用再试。';
  }
  return '摄像头没有打开，可能是权限、系统限制或浏览器不支持。可以先用相册二维码。';
}

export async function checkWebXr() {
  if (!navigator.xr || typeof navigator.xr.isSessionSupported !== 'function') {
    return {
      status: 'unsupported',
      text: '浏览器没有 WebXR。iPhone 的 Safari 目前不支持网页 AR；安卓也要系统和浏览器都支持。',
    };
  }
  try {
    const supported = await withTimeout(
      navigator.xr.isSessionSupported('immersive-ar'),
      3500,
      'check-timeout',
    );
    if (supported) {
      return {
        status: 'supported',
        text: '这台手机报告支持网页 AR。能不能对齐还要现场实测，不能当放线依据。',
      };
    }
    return {
      status: 'unsupported',
      text: '浏览器有 WebXR，但这台手机没有可用的 AR 服务，或系统没有开放。可以改用下面的「透视相机」。',
    };
  } catch (error) {
    return {
      status: 'unsupported',
      text: 'AR 检测超时或失败。可能是系统 AR 服务没装好；可以改用「透视相机」。',
    };
  }
}

export async function checkCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    return {
      status: 'unsupported',
      text: '这个浏览器不能直接打开摄像头。可以改用相册里的二维码图片。',
    };
  }
  try {
    const stream = await withTimeout(
      navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      }),
      10000,
      'camera-timeout',
    );
    stream.getTracks().forEach((track) => track.stop());
    return {
      status: 'supported',
      text: '后置摄像头可以打开。画面只在本机使用，不截屏、不上传。',
    };
  } catch (error) {
    return {
      status: error?.message === 'camera-timeout' ? 'timeout' : 'unsupported',
      text:
        error?.message === 'camera-timeout'
          ? '摄像头打开超时，可能被系统或别的应用占着。关掉其他相机应用再试。'
          : cameraErrorReason(error),
    };
  }
}

export async function checkOrientation() {
  if (!('DeviceOrientationEvent' in window)) {
    return {
      status: 'unsupported',
      text: '浏览器读不到方向传感器。透视相机只能用手动滑杆调朝向。',
    };
  }
  const request = window.DeviceOrientationEvent?.requestPermission;
  if (typeof request === 'function') {
    try {
      const result = await withTimeout(request(), 5000, 'orientation-timeout');
      if (result === 'granted') {
        return {
          status: 'supported',
          text: '方向传感器权限已允许。iOS 需要每次打开页面重新确认。',
        };
      }
      return {
        status: 'denied',
        text: '方向传感器权限被拒绝。透视相机仍能打开，但只能用手动滑杆转视角。',
      };
    } catch (error) {
      return {
        status: 'unsupported',
        text: '方向传感器权限没有确认，或系统不支持。可以手动滑杆转视角。',
      };
    }
  }
  return {
    status: 'supported',
    text: '浏览器有方向传感器接口。实际是否转动，要在手机上试。',
  };
}

export function recommendMode({ xr, camera, orientation }) {
  const cameraOk = camera?.status === 'supported';
  const xrOk = xr?.status === 'supported';
  const orientationOk = orientation?.status === 'supported';
  if (xrOk && cameraOk && orientationOk) {
    return '这台手机可以试 AR 实验模式；不稳时退回「透视相机」，用滑杆调朝向。';
  }
  if (cameraOk) {
    return orientationOk
      ? '这台手机适合用「透视相机」：相机画面加方向传感器，站定转头看。'
      : '这台手机可以用「透视相机」，但方向传感器不可用，要靠滑杆调朝向。';
  }
  return '这台手机暂时用不了相机叠加。仍可用 3D 透视、二维码交底和扫码定位，它们不依赖 AR。';
}
