/**
 * 交底长图:把排好的卡片转成 PNG,再交给手机分享菜单。
 * 图片只在本机生成,不上传;浏览器不支持分享文件时退化为下载。
 */

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function canvasBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('图片没有生成。'));
    }, 'image/png');
  });
}

function canShareFile(file) {
  try {
    if (typeof navigator.share !== 'function') return false;
    if (typeof navigator.canShare !== 'function') return false;
    return navigator.canShare({ files: [file] });
  } catch (error) {
    return false;
  }
}

/**
 * @returns {'shared'|'cancelled'|'downloaded'}
 */
export async function shareCardImage(card, filename) {
  if (!card) throw new Error('没有可以分享的卡片。');

  if (document.fonts?.ready) await document.fonts.ready;
  document.body.append(card);

  try {
    await Promise.all(
      Array.from(card.querySelectorAll('img')).map((image) => (
        image.decode ? image.decode().catch(() => {}) : Promise.resolve()
      )),
    );
    const { default: html2canvas } = await import('html2canvas');
    const canvas = await html2canvas(card, {
      scale: 2,
      backgroundColor: '#ffffff',
      logging: false,
    });
    const blob = await canvasBlob(canvas);

    let file = null;
    try {
      file = new File([blob], filename, { type: 'image/png' });
    } catch (error) {
      file = null;
    }

    if (file && canShareFile(file)) {
      try {
        await navigator.share({ files: [file], title: '交底卡' });
        return 'shared';
      } catch (error) {
        // 用户自己关掉分享菜单,不算失败
        if (error?.name === 'AbortError') return 'cancelled';
        // 其余情况(例如系统没给分享权限)退化成下载,至少拿到图
        console.warn('[share] 分享菜单没打开,改为下载', error);
      }
    }

    downloadBlob(blob, filename);
    return 'downloaded';
  } finally {
    card.remove();
  }
}
