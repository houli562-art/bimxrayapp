/**
 * 现场照片压缩和签字导出。
 * 照片只在浏览器里压小,不上传;压缩后是一段 data URL,直接存进本地记录。
 */

const MAX_EDGE = 1280;
const JPEG_QUALITY = 0.76;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('这张照片读不出来，换一张试试。'));
    };
    image.src = url;
  });
}

export async function compressPhotoFile(file) {
  if (!file) throw new Error('没有选到照片。');
  if (!String(file.type || '').startsWith('image/')) {
    throw new Error('这不是图片文件。');
  }

  const image = await loadImage(file);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) throw new Error('这张照片读不出来，换一张试试。');

  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));

  const context = canvas.getContext('2d');
  if (!context) throw new Error('这台设备处理不了照片。');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}

export function signatureDataUrl(canvas, hasInk) {
  if (!canvas || !hasInk) return '';
  try {
    return canvas.toDataURL('image/png');
  } catch (error) {
    console.warn('[records] 签字导出失败', error);
    return '';
  }
}
