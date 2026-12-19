import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import Eye from 'lucide/dist/esm/icons/eye.mjs';
import Section from 'lucide/dist/esm/icons/square-axis-horizontal.mjs';
import Sliders from 'lucide/dist/esm/icons/sliders-horizontal.mjs';
import Route from 'lucide/dist/esm/icons/route.mjs';
import ScanLine from 'lucide/dist/esm/icons/scan-line.mjs';
import Camera from 'lucide/dist/esm/icons/camera.mjs';
import Calculator from 'lucide/dist/esm/icons/calculator.mjs';
import Close from 'lucide/dist/esm/icons/x.mjs';
import ChevronLeft from 'lucide/dist/esm/icons/chevron-left.mjs';
import ChevronRight from 'lucide/dist/esm/icons/chevron-right.mjs';
import ChevronUp from 'lucide/dist/esm/icons/chevron-up.mjs';
import Paperclip from 'lucide/dist/esm/icons/paperclip.mjs';
import MapPin from 'lucide/dist/esm/icons/map-pin.mjs';
import Palette from 'lucide/dist/esm/icons/palette.mjs';
import ClipboardList from 'lucide/dist/esm/icons/clipboard-list.mjs';
import Smartphone from 'lucide/dist/esm/icons/smartphone.mjs';
import Info from 'lucide/dist/esm/icons/info.mjs';
import FileDown from 'lucide/dist/esm/icons/file-down.mjs';
import Menu from 'lucide/dist/esm/icons/menu.mjs';
import Layers from 'lucide/dist/esm/icons/layers.mjs';
import BookOpen from 'lucide/dist/esm/icons/book-open.mjs';
import Upload from 'lucide/dist/esm/icons/upload.mjs';
import FolderOpen from 'lucide/dist/esm/icons/folder-open.mjs';
import Package from 'lucide/dist/esm/icons/package.mjs';
import RotateCcw from 'lucide/dist/esm/icons/rotate-ccw.mjs';
import RefreshCw from 'lucide/dist/esm/icons/refresh-cw.mjs';
import ScrollText from 'lucide/dist/esm/icons/scroll-text.mjs';
import Link from 'lucide/dist/esm/icons/link.mjs';
import Star from 'lucide/dist/esm/icons/star.mjs';
import Mail from 'lucide/dist/esm/icons/mail.mjs';
import UserRound from 'lucide/dist/esm/icons/user-round.mjs';
import Globe from 'lucide/dist/esm/icons/globe.mjs';
import ExternalLink from 'lucide/dist/esm/icons/external-link.mjs';
import QrCode from 'lucide/dist/esm/icons/qr-code.mjs';
import ListChecks from 'lucide/dist/esm/icons/list-checks.mjs';
import Volume2 from 'lucide/dist/esm/icons/volume-2.mjs';
import Share2 from 'lucide/dist/esm/icons/share-2.mjs';
import Sparkles from 'lucide/dist/esm/icons/sparkles.mjs';
import CircleHelp from 'lucide/dist/esm/icons/circle-question-mark.mjs';
import MessageCircle from 'lucide/dist/esm/icons/message-circle.mjs';

// 只登记用到的图标，构建时直接写成静态 SVG，不让图标库进运行包。
const ICONS = {
  eye: Eye,
  section: Section,
  sliders: Sliders,
  route: Route,
  scan: ScanLine,
  camera: Camera,
  calculator: Calculator,
  close: Close,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  palette: Palette,
  clipboard: ClipboardList,
  smartphone: Smartphone,
  info: Info,
  'file-down': FileDown,
  menu: Menu,
  layers: Layers,
  'book-open': BookOpen,
  upload: Upload,
  'folder-open': FolderOpen,
  package: Package,
  'rotate-ccw': RotateCcw,
  'refresh-cw': RefreshCw,
  'scroll-text': ScrollText,
  link: Link,
  star: Star,
  mail: Mail,
  'user-round': UserRound,
  globe: Globe,
  'external-link': ExternalLink,
  'qr-code': QrCode,
  'list-checks': ListChecks,
  'volume-2': Volume2,
  'share-2': Share2,
  sparkles: Sparkles,
  'circle-help': CircleHelp,
  'message-circle': MessageCircle,
  paperclip: Paperclip,
  'chevron-up': ChevronUp,
  'map-pin': MapPin,
};

const SVG_ATTRS =
  'xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" ' +
  'stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

function escapeAttr(value) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function renderNode([tag, attrs, children]) {
  const attrText = Object.entries(attrs || {})
    .map(([name, value]) => `${name}="${escapeAttr(String(value))}"`)
    .join(' ');
  const open = attrText ? `<${tag} ${attrText}` : `<${tag}`;
  if (!children || children.length === 0) return `${open}/>`;
  return `${open}>${children.map(renderNode).join('')}</${tag}>`;
}

function renderIcon(name, className) {
  const node = ICONS[name];
  if (!node) return null;
  const classAttr = className ? ` class="${escapeAttr(className)}"` : '';
  return `<svg${classAttr} ${SVG_ATTRS}>${node.map(renderNode).join('')}</svg>`;
}

function inlineIcons() {
  return {
    name: 'inline-lucide-icons',
    transformIndexHtml(html) {
      return html.replace(
        /<span([^>]*?)\sdata-icon="([^"]+)"([^>]*)><\/span>/g,
        (match, before, name, after) => {
          const classMatch = /\bclass="([^"]*)"/.exec(`${before} ${after}`);
          const svg = renderIcon(name, classMatch?.[1]);
          if (!svg) throw new Error(`[icons] 未登记的图标：${name}`);
          return svg;
        },
      );
    },
  };
}

const packageInfo = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
);

const BUILD_TIME = new Date().toISOString();
let BUILD_COMMIT = '';
try {
  BUILD_COMMIT = execSync('git rev-parse --short HEAD', {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
} catch (error) {
  BUILD_COMMIT = '';
}

/**
 * 构建时生成 version.json,「检查更新」读它。
 * 版本号只认 package.json,不手写第二份,免得对不上。
 */
function versionFile() {
  const body = JSON.stringify({
    version: packageInfo.version,
    builtAt: BUILD_TIME,
    commit: BUILD_COMMIT,
  });
  return {
    name: 'version-json',
    configureServer(server) {
      server.middlewares.use('/version.json', (request, response) => {
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.setHeader('Cache-Control', 'no-store');
        response.end(body);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: body });
    },
  };
}

export default defineConfig({
  plugins: [inlineIcons(), versionFile()],
  define: {
    __BUILD_TIME__: JSON.stringify(BUILD_TIME),
    __BUILD_COMMIT__: JSON.stringify(BUILD_COMMIT),
  },
});
