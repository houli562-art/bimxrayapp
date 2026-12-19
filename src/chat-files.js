/**
 * AI 助手附件:在本机把文件读成文字或图片,再交给用户自己配置的接口。
 * 文件不上传到本项目服务器;只有发送时,内容才会发给用户填的 AI 接口。
 */

import { unzipSync } from 'fflate';
import { compressPhotoFile } from './proof-media.js';

export const MAX_CHAT_FILES = 5;
export const MAX_CHAT_FILE_BYTES = 20 * 1024 * 1024;
const MAX_TEXT_CHARS = 40000;
const MAX_PDF_PAGES = 30;

const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'json', 'csv', 'tsv', 'xml', 'html', 'htm', 'css',
  'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'py', 'java', 'c', 'cpp', 'h', 'hpp',
  'cs', 'go', 'rs', 'sql', 'log', 'yaml', 'yml', 'ini', 'conf', 'ifc',
]);

function extensionOf(name) {
  const parts = String(name || '').toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
}

function decodeText(bytes) {
  let text = new TextDecoder('utf-8').decode(bytes);
  if (text.includes('�')) {
    try {
      const gbk = new TextDecoder('gb18030').decode(bytes);
      if (!gbk.includes('�')) text = gbk;
    } catch (error) {}
  }
  return text;
}

function localElements(root, localName) {
  const out = [];
  const all = root.getElementsByTagName('*');
  for (let index = 0; index < all.length; index += 1) {
    if (all[index].localName === localName) out.push(all[index]);
  }
  return out;
}

function xmlFrom(bytes) {
  const doc = new DOMParser().parseFromString(decodeText(bytes), 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('文件里的 XML 读不出来。');
  return doc;
}

function readTextFile(bytes, name) {
  const text = decodeText(bytes);
  if (name.endsWith('.json')) {
    try {
      JSON.parse(text);
    } catch (error) {
      throw new Error('JSON 格式不对，读不出来。');
    }
  }
  return text;
}

function extractDocx(bytes) {
  const files = unzipSync(bytes);
  const docFile = files['word/document.xml'];
  if (!docFile) throw new Error('这个 Word 文件里没有正文。');
  const doc = xmlFrom(docFile);
  const lines = [];
  for (const paragraph of localElements(doc, 'p')) {
    const text = localElements(paragraph, 't').map((node) => node.textContent || '').join('');
    if (text.trim()) lines.push(text);
  }
  return lines.join('\n');
}

function sheetNumber(name) {
  const match = /(\d+)\.xml$/i.exec(name);
  return match ? Number(match[1]) : 0;
}

function extractXlsx(bytes) {
  const files = unzipSync(bytes);
  const shared = [];
  const sharedFile = files['xl/sharedStrings.xml'];
  if (sharedFile) {
    const sharedDoc = xmlFrom(sharedFile);
    for (const si of localElements(sharedDoc, 'si')) {
      shared.push(localElements(si, 't').map((node) => node.textContent || '').join(''));
    }
  }
  const sheetFiles = Object.keys(files)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
    .sort((a, b) => sheetNumber(a) - sheetNumber(b));
  if (!sheetFiles.length) throw new Error('这个 Excel 文件里没有工作表。');
  const lines = [];
  for (const sheetName of sheetFiles) {
    const doc = xmlFrom(files[sheetName]);
    for (const row of localElements(doc, 'row')) {
      const cells = [];
      for (const cell of localElements(row, 'c')) {
        const type = cell.getAttribute('t') || '';
        let value = '';
        if (type === 's') {
          const indexNode = localElements(cell, 'v')[0];
          value = shared[Number(indexNode?.textContent)] ?? '';
        } else if (type === 'inlineStr') {
          value = localElements(cell, 't').map((node) => node.textContent || '').join('');
        } else {
          value = localElements(cell, 'v')[0]?.textContent || '';
        }
        cells.push(value);
      }
      while (cells.length && !cells[cells.length - 1].trim()) cells.pop();
      if (cells.some((value) => value.trim())) lines.push(cells.join('\t'));
    }
    if (lines.length) lines.push('');
  }
  return lines.join('\n');
}

function extractPptx(bytes) {
  const files = unzipSync(bytes);
  const slideFiles = Object.keys(files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => sheetNumber(a) - sheetNumber(b));
  if (!slideFiles.length) throw new Error('这个 PPT 文件里没有幻灯片。');
  const pages = [];
  for (const slideName of slideFiles) {
    const doc = xmlFrom(files[slideName]);
    const lines = [];
    for (const paragraph of localElements(doc, 'p')) {
      const text = localElements(paragraph, 't').map((node) => node.textContent || '').join('');
      if (text.trim()) lines.push(text);
    }
    if (lines.length) pages.push(lines.join('\n'));
  }
  return pages.join('\n\n');
}

async function extractPdf(bytes) {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: bytes });
  const doc = await task.promise;
  const pages = Math.min(doc.numPages, MAX_PDF_PAGES);
  const out = [];
  for (let pageNumber = 1; pageNumber <= pages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    let line = '';
    for (const item of content.items) {
      if (typeof item.str !== 'string') continue;
      line += item.str;
      if (item.hasEOL) {
        if (line.trim()) out.push(line.trim());
        line = '';
      } else if (item.str && !/\s$/.test(item.str)) {
        line += ' ';
      }
    }
    if (line.trim()) out.push(line.trim());
    if (pageNumber < pages) out.push('');
  }
  await doc.destroy();
  return out.join('\n');
}

function limitText(text) {
  const clean = String(text || '').replace(/\u0000/g, '').trim();
  if (clean.length <= MAX_TEXT_CHARS) return clean;
  return `${clean.slice(0, MAX_TEXT_CHARS)}\n（内容太长，后面的已截断）`;
}

/**
 * 读取一个附件。图片压成 data URL;文档在本机抽成文字。
 * @returns {Promise<{id:string,name:string,kind:'image'|'text',dataUrl?:string,text?:string}>}
 */
export async function prepareChatFile(file) {
  if (!file) throw new Error('没有选到文件。');
  if (file.size > MAX_CHAT_FILE_BYTES) throw new Error('文件超过 20 MB，换一个小一点的。');
  const name = file.name || '未命名文件';
  const ext = extensionOf(name);
  const type = String(file.type || '').toLowerCase();
  const id = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  if (ext === 'glb' || ext === 'gltf') {
    throw new Error('模型文件（.glb / .gltf）不在这里分析。');
  }

  if (type.startsWith('image/')) {
    const dataUrl = await compressPhotoFile(file);
    return { id, name, kind: 'image', dataUrl };
  }

  if (ext === 'pdf' || type === 'application/pdf') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = limitText(await extractPdf(bytes));
    if (!text) throw new Error('这个 PDF 里没有读出文字，可能需要先转成图片或文字。');
    return { id, name, kind: 'text', text };
  }

  if (ext === 'docx' || type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = limitText(extractDocx(bytes));
    if (!text) throw new Error('这个 Word 文件里没有读出文字。');
    return { id, name, kind: 'text', text };
  }

  if (ext === 'xlsx' || type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = limitText(extractXlsx(bytes));
    if (!text) throw new Error('这个 Excel 文件里没有读出内容。');
    return { id, name, kind: 'text', text };
  }

  if (ext === 'pptx' || type === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = limitText(extractPptx(bytes));
    if (!text) throw new Error('这个 PPT 文件里没有读出文字。');
    return { id, name, kind: 'text', text };
  }

  if (TEXT_EXTENSIONS.has(ext) || type.startsWith('text/') || type === 'application/json') {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const text = limitText(readTextFile(bytes, name));
    if (!text) throw new Error('这个文件是空的。');
    return { id, name, kind: 'text', text };
  }

  if (['doc', 'xls', 'ppt'].includes(ext)) {
    throw new Error('老式 .doc / .xls / .ppt 读不了，另存为 .docx / .xlsx / .pptx 或 PDF 再试。');
  }

  throw new Error(`不支持 ${ext ? `.${ext}` : '这种'} 文件。`);
}
