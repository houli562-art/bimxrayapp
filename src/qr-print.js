/**
 * 交底二维码:生成二维码矩阵,排成 A4 打印页,再交给 PDF。
 * 二维码只放一个网页链接,不放大段文字;链接里带构件 key 和构件编号。
 */

import { encode } from 'uqr';

const PER_PAGE = 12;
const QR_TARGET_PX = 512;

export function qrPayloadForPipe(pipe, { baseUrl, modelKey } = {}) {
  const url = new URL(baseUrl || 'https://bim.chenshen.site/');
  if (pipe?.key) url.searchParams.set('pipe', pipe.key);
  if (pipe?.code && pipe.code !== '资料里没有') url.searchParams.set('code', pipe.code);
  if (modelKey) url.searchParams.set('model', modelKey);
  return url.toString();
}

export function makeQrCanvas(text) {
  // 边距 4 个模块,给扫码器留白;M 级纠错,贴纸有点脏也能扫
  const qr = encode(text, { ecc: 'M', border: 4 });
  const modulePx = Math.max(4, Math.ceil(QR_TARGET_PX / qr.size));
  const canvas = document.createElement('canvas');
  canvas.width = qr.size * modulePx;
  canvas.height = qr.size * modulePx;
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000000';
  qr.data.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (!dark) return;
      context.fillRect(x * modulePx, y * modulePx, modulePx, modulePx);
    });
  });
  return canvas;
}

function buildPage(pipes, pageIndex, pageCount, totalCount, meta) {
  const page = document.createElement('section');
  page.className = 'qr-print-page';

  const head = document.createElement('header');
  head.className = 'qr-print-head';
  const title = document.createElement('h1');
  title.textContent = pageIndex === 0 ? '交底二维码' : '交底二维码（续）';
  const sub = document.createElement('p');
  sub.className = 'qr-print-sub';
  const modelLabel = meta.modelLabel && meta.modelLabel !== meta.projectName
    ? ` · ${meta.modelLabel}`
    : '';
  sub.textContent = `${meta.projectName}${modelLabel} · 共 ${totalCount} 个构件`;
  const guide = document.createElement('p');
  guide.className = 'qr-print-guide';
  guide.textContent = '封板前扫一次看交底；装完再扫一次，拍照、签字。';
  head.append(title, sub, guide);

  const grid = document.createElement('div');
  grid.className = 'qr-print-grid';
  for (const pipe of pipes) {
    const cell = document.createElement('article');
    cell.className = 'qr-print-cell';

    const qrCanvas = makeQrCanvas(
      qrPayloadForPipe(pipe, { baseUrl: meta.baseUrl, modelKey: meta.modelKey }),
    );
    qrCanvas.className = 'qr-print-code';

    const name = document.createElement('h2');
    name.className = 'qr-print-name';
    name.textContent = pipe.name || pipe.code || '未命名构件';

    const code = document.createElement('p');
    code.className = 'qr-print-pipe-code';
    code.textContent = pipe.code && pipe.code !== '资料里没有' ? pipe.code : '资料里没有编号';

    const system = document.createElement('p');
    system.className = 'qr-print-system';
    system.textContent = pipe.system || pipe.type || '';

    cell.append(qrCanvas, name, code);
    if (system.textContent) cell.append(system);
    grid.append(cell);
  }

  const foot = document.createElement('footer');
  foot.className = 'qr-print-foot';
  const pageNumber = document.createElement('span');
  pageNumber.textContent = `第 ${pageIndex + 1} / ${pageCount} 页`;
  const source = document.createElement('span');
  source.textContent = meta.sourceLine;
  const warning = document.createElement('span');
  warning.textContent = '二维码只用于打开交底卡，不证明安装合格。';
  foot.append(pageNumber, source, warning);

  page.append(head, grid, foot);
  return page;
}

/**
 * 按 12 个一页排好 A4 页面。返回外层容器,PDF 生成后由调用方移除。
 */
export function buildQrPrintSheet({ pipes, meta }) {
  const sheet = document.createElement('div');
  sheet.className = 'qr-print-sheet';
  sheet.setAttribute('aria-hidden', 'true');

  const total = pipes.length;
  const pageCount = Math.max(1, Math.ceil(total / PER_PAGE));
  for (let index = 0; index < pageCount; index += 1) {
    const chunk = pipes.slice(index * PER_PAGE, (index + 1) * PER_PAGE);
    sheet.append(buildPage(chunk, index, pageCount, total, meta));
  }
  return sheet;
}

export async function saveQrPrintSheetAsPdf(sheet, filename) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  if (document.fonts?.ready) await document.fonts.ready;
  document.body.append(sheet);

  try {
    const pages = Array.from(sheet.querySelectorAll('.qr-print-page'));
    if (!pages.length) throw new Error('没有排好的二维码页面。');

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    for (const [index, page] of pages.entries()) {
      const canvas = await html2canvas(page, {
        scale: 2,
        backgroundColor: '#ffffff',
        logging: false,
      });
      if (index > 0) pdf.addPage();
      // 页面按 190 × 277 mm 排,正好是 A4 去掉 10 mm 页边
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 10, 10, 190, 277);
    }
    pdf.save(filename);
  } finally {
    sheet.remove();
  }
}

export { PER_PAGE as QR_PER_PAGE };
