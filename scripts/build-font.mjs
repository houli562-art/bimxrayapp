/**
 * 生成设置里“圆体 · 昭源环方”用的字体。
 *
 * 默认走“按用字裁剪”:如果本机有 .cache/ChironGoRoundTCVF.ttf(50MB 源文件,
 * 不入库),就用 subset-font 只保留界面用到的字,输出一个几十 KB 的 woff2。
 * 没有源文件时,用已经提交的 public/fonts/chiron/chiron.woff2;
 * 再没有,就退回官方分片方案。
 *
 * 字体许可证:SIL Open Font License 1.1,许可证放在 public/fonts/chiron/LICENSE.md。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packageDir = path.join(projectRoot, 'node_modules', 'chiron-go-round-tc-webfont');
const cacheFont = path.join(projectRoot, '.cache', 'ChironGoRoundTCVF.ttf');
const outputDir = path.join(projectRoot, 'public', 'fonts', 'chiron');
const outputCss = path.join(outputDir, 'chiron.css');
const subsetFontFile = path.join(outputDir, 'chiron.woff2');

const FONT_FAMILY = 'Chiron GoRound TC WS';

/* UI 样稿(docs/ui-proto)也要参与按字裁剪,否则样稿里的新字会掉回系统字体 */
const protoDir = path.join(projectRoot, 'docs', 'ui-proto');

/* 明朝体(TRW UD Mincho):同样是 SIL OFL 1.1,按用字裁剪成一个小 woff2 */
const trwCacheFont = path.join(projectRoot, '.cache', 'TRWUDMincho-Regular.ttf');
const trwOutputDir = path.join(projectRoot, 'public', 'fonts', 'trw');
const trwOutputCss = path.join(trwOutputDir, 'trw.css');
const trwSubsetFile = path.join(trwOutputDir, 'trw-ud-mincho.woff2');
const TRW_FONT_FAMILY = 'TRW UD Mincho WS';

function collectSourceFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (
      entry.name.endsWith('.js') ||
      entry.name.endsWith('.html') ||
      entry.name.endsWith('.json')
    ) {
      files.push(fullPath);
    }
  }
  return files;
}

function readText(file) {
  let text = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.js')) {
    text = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  } else {
    text = text.replace(/<!--[\s\S]*?-->/g, '');
  }
  return text;
}

function collectCharacters() {
  const characters = new Set();
  for (let code = 0x20; code <= 0x7e; code += 1) {
    characters.add(String.fromCodePoint(code));
  }
  for (const ch of '，。！？；：、“”‘’（）《》—…·') {
    characters.add(ch);
  }

  for (const file of [
    path.join(projectRoot, 'index.html'),
    ...collectSourceFiles(path.join(projectRoot, 'src')),
    ...(fs.existsSync(protoDir) ? collectSourceFiles(protoDir) : []),
  ]) {
    if (!fs.existsSync(file)) continue;
    for (const ch of readText(file)) {
      if (ch.codePointAt(0) >= 0x2e80) characters.add(ch);
    }
  }

  return characters;
}

function writeSubsetCss(sizeLabel) {
  // 改用单文件子集后,把之前的分片清掉,避免白占体积
  fs.rmSync(path.join(outputDir, 'woff2'), { recursive: true, force: true });

  const css = `/**
 * 昭源環方 Chiron GoRound TC · SIL Open Font License 1.1
 * 来源:https://github.com/chiron-fonts/chiron-go-round-tc
 * 按界面用字裁剪,只保留需要的字${sizeLabel ? `(约 ${sizeLabel})` : ''}。
 */

@font-face {
  font-family: '${FONT_FAMILY}';
  font-style: normal;
  font-weight: 200 900;
  font-display: swap;
  src: url('./chiron.woff2') format('woff2-variations'),
       url('./chiron.woff2') format('woff2 supports variations');
}
`;
  fs.writeFileSync(outputCss, css, 'utf8');
}

function writeEmptyCss(reason) {
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(outputCss, `/* 圆体没有生成:${reason}。界面会用系统字体。 */\n`, 'utf8');
  console.warn(`[font] ${reason},字体文件跳过`);
}

async function subsetOffline() {
  if (!fs.existsSync(cacheFont)) return false;
  let subsetFont;
  try {
    ({ default: subsetFont } = await import('subset-font'));
  } catch (error) {
    return false;
  }

  const characters = collectCharacters();
  const text = [...characters].join('');
  const source = fs.readFileSync(cacheFont);

  try {
    const woff2 = await subsetFont(source, text, { targetFormat: 'woff2' });
    fs.mkdirSync(outputDir, { recursive: true });
    fs.writeFileSync(subsetFontFile, woff2);
    const kb = Math.round(woff2.length / 1024);
    writeSubsetCss(`${kb} KB`);
    console.log(`[font] 圆体已裁剪:${characters.size} 个字,约 ${kb} KB`);
    return true;
  } catch (error) {
    console.warn(`[font] 裁剪失败:${error && error.message ? error.message : error}`);
    return false;
  }
}

function useCommittedSubset() {
  if (!fs.existsSync(subsetFontFile)) return false;
  const kb = Math.round(fs.statSync(subsetFontFile).size / 1024);
  writeSubsetCss(`${kb} KB`);
  console.log(`[font] 使用已提交的圆体子集,约 ${kb} KB`);
  return true;
}

/* ---------- 兼容旧方案:官方分片 ---------- */

function writeChunkedCss() {
  const cssPath = path.join(packageDir, 'css', 'vf.css');
  if (!fs.existsSync(cssPath)) {
    writeEmptyCss('没有找到 chiron-go-round-tc-webfont,请先 npm install');
    return false;
  }

  const sourceCss = fs.readFileSync(cssPath, 'utf8');
  const faces = [];

  for (const match of sourceCss.matchAll(/@font-face\s*\{([\s\S]*?)\}/g)) {
    const block = match[1];
    const url = (block.match(/url\('([^']+)'\)/) || [])[1];
    const unicodeRange = (block.match(/unicode-range:\s*([^;]+);/) || [])[1];
    if (!url || !unicodeRange) continue;

    const ranges = [];
    for (const part of unicodeRange.split(',')) {
      const token = part.trim().toLowerCase();
      const simple = token.match(/^u\+([0-9a-f]+)(?:-([0-9a-f]+))?$/);
      const wildcard = token.match(/^u\+([0-9a-f?]+)$/);
      if (simple) {
        const low = Number.parseInt(simple[1], 16);
        const high = simple[2] ? Number.parseInt(simple[2], 16) : low;
        ranges.push([low, high]);
      } else if (wildcard && wildcard[1].includes('?')) {
        const low = Number.parseInt(wildcard[1].replace(/\?/g, '0'), 16);
        const high = Number.parseInt(wildcard[1].replace(/\?/g, 'f'), 16);
        ranges.push([low, high]);
      }
    }

    if (ranges.length > 0) faces.push({ url, block, ranges });
  }

  const characters = collectCharacters();
  const neededFaces = new Map();
  for (const ch of characters) {
    const cp = ch.codePointAt(0);
    const face = faces.find((candidate) =>
      candidate.ranges.some(([low, high]) => cp >= low && cp <= high),
    );
    if (face) neededFaces.set(face.url, face);
  }

  if (neededFaces.size === 0) {
    writeEmptyCss('字体包里没有找到需要的字');
    return false;
  }

  fs.mkdirSync(outputDir, { recursive: true });
  let totalBytes = 0;
  const cssBlocks = [];

  for (const [url, face] of neededFaces) {
    const relative = url.replace(/^\.\.\//, '');
    const sourceFile = path.join(packageDir, relative);
    const targetFile = path.join(outputDir, relative);
    if (!fs.existsSync(sourceFile)) continue;

    fs.mkdirSync(path.dirname(targetFile), { recursive: true });
    fs.copyFileSync(sourceFile, targetFile);
    totalBytes += fs.statSync(targetFile).size;
    cssBlocks.push(
      face.block
        .replace(/url\('\.\.\/woff2\//g, "url('./woff2/")
        .replace(/\s+$/g, ''),
    );
  }

  const header = `/* 昭源環方 Chiron GoRound TC · SIL OFL 1.1 · 官方分片 ${cssBlocks.length} 个,约 ${Math.round(totalBytes / 1024)} KB */\n\n`;
  fs.writeFileSync(
    outputCss,
    header + cssBlocks.map((block) => `@font-face {${block}}`).join('\n\n') + '\n',
    'utf8',
  );
  console.log(`[font] 圆体分片 ${cssBlocks.length} 个,约 ${Math.round(totalBytes / 1024)} KB`);
  return true;
}

/* ---------- 明朝体:TRW UD Mincho ---------- */

function writeTrwCss(sizeLabel) {
  const css = `/**
 * TRW UD明朝(TRW UD Mincho) · SIL Open Font License 1.1
 * 基础字体:BIZ UDMincho,Copyright 2022 The BIZ UDMincho Project Authors
 * 来源:https://github.com/googlefonts/morisawa-biz-ud-mincho
 * 按界面用字裁剪,只保留需要的字${sizeLabel ? `(约 ${sizeLabel})` : ''}。
 */

@font-face {
  font-family: '${TRW_FONT_FAMILY}';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url('./trw-ud-mincho.woff2') format('woff2');
}
`;
  fs.writeFileSync(trwOutputCss, css, 'utf8');
}

function writeTrwEmptyCss(reason) {
  fs.mkdirSync(trwOutputDir, { recursive: true });
  fs.writeFileSync(trwOutputCss, `/* 明朝体没有生成:${reason}。界面会用系统衬线字体。 */\n`, 'utf8');
  console.warn(`[font] 明朝体${reason},字体文件跳过`);
}

async function subsetTrw() {
  if (!fs.existsSync(trwCacheFont)) return false;
  let subsetFont;
  try {
    ({ default: subsetFont } = await import('subset-font'));
  } catch (error) {
    return false;
  }

  const characters = collectCharacters();
  const text = [...characters].join('');
  const source = fs.readFileSync(trwCacheFont);

  try {
    const woff2 = await subsetFont(source, text, { targetFormat: 'woff2' });
    fs.mkdirSync(trwOutputDir, { recursive: true });
    fs.writeFileSync(trwSubsetFile, woff2);
    const kb = Math.round(woff2.length / 1024);
    writeTrwCss(`${kb} KB`);
    console.log(`[font] 明朝体已裁剪:${characters.size} 个字,约 ${kb} KB`);
    return true;
  } catch (error) {
    console.warn(`[font] 明朝体裁剪失败:${error && error.message ? error.message : error}`);
    return false;
  }
}

function useCommittedTrwSubset() {
  if (!fs.existsSync(trwSubsetFile)) return false;
  const kb = Math.round(fs.statSync(trwSubsetFile).size / 1024);
  writeTrwCss(`${kb} KB`);
  console.log(`[font] 使用已提交的明朝体子集,约 ${kb} KB`);
  return true;
}

/* ---------- 入口 ---------- */

await fs.promises.mkdir(outputDir, { recursive: true });
fs.copyFileSync(
  path.join(projectRoot, 'docs', 'chiron-OFL.md'),
  path.join(outputDir, 'LICENSE.md'),
);

const done =
  (await subsetOffline()) || useCommittedSubset() || writeChunkedCss();
if (!done) process.exitCode = 0;

/* 明朝体独立处理:源文件不在时用已提交的小子集,都没有就留空 CSS 回退系统衬线字体 */
await fs.promises.mkdir(trwOutputDir, { recursive: true });
fs.copyFileSync(
  path.join(projectRoot, 'docs', 'trw-ud-mincho-OFL.md'),
  path.join(trwOutputDir, 'LICENSE.md'),
);

const trwDone = (await subsetTrw()) || useCommittedTrwSubset();
if (!trwDone) writeTrwEmptyCss('没有源文件,也没有已提交的子集');
