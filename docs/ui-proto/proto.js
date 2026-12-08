/**
 * 主页面 UI 样稿:深色 / 银白两版对比
 *
 * - 3D 场景直接用正式工程的 initViewer,内容仍是教学样板
 * - 玻璃折射用 Hyalite 0.5.0(MIT),不支持时自动退回 CSS 磨砂
 * - 这个文件只服务于 docs/ui-proto,不会进入正式构建
 */

import { initViewer } from '/src/viewer.js';

const root = document.documentElement;
const app = document.getElementById('app');
const status = document.getElementById('status');
const viewerHost = document.getElementById('viewer');
const errorEl = document.getElementById('proto-error');

function showFatal(message) {
  if (!errorEl) return;
  errorEl.textContent = message;
  errorEl.hidden = false;
}

window.addEventListener('error', (event) => {
  // 字体、图片这类资源加载失败没有 message,不弹错误条,避免误报
  if (!event.message) return;
  showFatal(`样稿出错:${event.message}`);
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  showFatal(`样稿出错:${reason?.message || String(reason || '未知错误')}`);
});

let viewer = null;
try {
  viewer = initViewer(viewerHost);
} catch (error) {
  showFatal(`3D 初始化失败:${error?.message || '未知错误'}`);
}

/* ---------- 元素 ---------- */

const settingsButton = document.getElementById('settings-button');
const xrayButton = document.getElementById('xray-toggle');
const sectionButton = document.getElementById('section-toggle');
const sectionPanel = document.getElementById('section-panel');
const sectionTabs = Array.from(document.querySelectorAll('.proto-section-tab'));
const sectionLabel = document.getElementById('section-label');
const sectionValue = document.getElementById('section-value');
const sectionRange = document.getElementById('section-range');
const tabs = document.getElementById('tabs');
const tabButtons = Array.from(tabs.querySelectorAll('.proto-tab'));
const tabThumb = document.getElementById('tab-thumb');
const sheetLayer = document.getElementById('sheet-layer');
const settingsSheet = document.getElementById('settings-sheet');
const themeButtons = Array.from(document.querySelectorAll('[data-theme-option]'));
const materialButtons = Array.from(document.querySelectorAll('[data-material-option]'));
const materialStatus = document.getElementById('material-status');
const metaThemeColor = document.querySelector('meta[name="theme-color"]');

/* ---------- 状态 ---------- */

const glassTargets = Array.from(document.querySelectorAll('.proto-glass'));
const engine = window.Hyalite;
const canRefract = Boolean(engine?.supported?.() && window.ResizeObserver);

let themeMode = 'ink';
let material = canRefract ? 'liquid' : 'frosted';
let sheetOpen = false;
let sectionOpen = false;
let xrayOn = false;
let activeTab = '透视';
let activeAxis = 'y';

const FALLBACK_LIMITS = {
  y: { min: 0, max: 3, step: 0.05, initial: 3, label: '高度' },
  x: { min: -3.55, max: 3.55, step: 0.05, initial: 2.6, label: '位置' },
  z: { min: -2.8, max: 2.8, step: 0.05, initial: 2.0, label: '位置' },
};
const limits = viewer?.sectionLimits || FALLBACK_LIMITS;
const positions = {
  y: limits.y.initial,
  x: limits.x.initial,
  z: limits.z.initial,
};

/* ---------- 玻璃折射 ---------- */

const PRESETS = {
  bar: {
    bevel: 16,
    thickness: 28,
    slope: 2.2,
    shape: 'squircle',
    blur: 0,
    dispersion: 0,
    shade: 0.4,
    rim: 1.5,
    edgeW: 3,
    sat: 1,
    edge: 0.3,
    light: -45,
    smooth: 1,
  },
  panel: {
    bevel: 24,
    thickness: 40,
    slope: 2.4,
    shape: 'squircle',
    blur: 0,
    dispersion: 0,
    shade: 0.44,
    rim: 1.6,
    edgeW: 3,
    sat: 1,
    edge: 0.32,
    light: -45,
    smooth: 1,
  },
  sheet: {
    bevel: 32,
    thickness: 48,
    slope: 2.4,
    shape: 'squircle',
    blur: 0,
    dispersion: 0,
    shade: 0.44,
    rim: 1.7,
    edgeW: 3,
    sat: 1,
    edge: 0.32,
    light: -45,
    smooth: 1,
  },
};

const attached = new Set();

function optionsFor(element) {
  const preset = PRESETS[element.dataset.refract] || PRESETS.bar;
  if (themeMode === 'silver') {
    // 浅色底上把暗边和亮边都收一点,免得像一圈灰框
    return {
      ...preset,
      shade: preset.shade * 0.45,
      rim: preset.rim * 0.75,
      edge: preset.edge * 0.7,
    };
  }
  return preset;
}

function isVisible(element) {
  if (!element || !element.isConnected) return false;
  if (element === sectionPanel && !sectionOpen) return false;
  if (element === settingsSheet && !sheetOpen) return false;
  return !element.closest('[hidden]');
}

function attachGlass(element) {
  if (!canRefract || material !== 'liquid' || !engine || !isVisible(element)) return;
  if (attached.has(element)) return;
  try {
    engine.attach(element, optionsFor(element));
    attached.add(element);
  } catch (error) {
    // 挂不上就用 CSS 磨砂兜底,不影响看界面
    element.style.removeProperty('--hyalite');
    element.style.removeProperty('--hyalite-edge');
  }
}

function detachGlass(element) {
  if (!attached.delete(element) || !engine) return;
  try {
    engine.detach(element);
  } catch (error) {
    // 已经卸掉或引擎异常,忽略即可
  }
}

function detachAll() {
  for (const element of Array.from(attached)) detachGlass(element);
}

function refreshGlass() {
  if (!canRefract || material !== 'liquid') {
    detachAll();
    return;
  }
  for (const element of glassTargets) {
    if (isVisible(element)) attachGlass(element);
    else detachGlass(element);
  }
}

function syncMaterialUI() {
  for (const button of materialButtons) {
    const value = button.dataset.materialOption;
    const active = value === material;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-checked', String(active));
    if (value === 'liquid') button.disabled = !canRefract;
  }

  if (!canRefract) {
    materialStatus.textContent = '这台浏览器不支持折射,已自动用磨砂。';
  } else if (material === 'liquid') {
    materialStatus.textContent = '液态 · 面板边缘折射背后的模型,面板不在画面里时会停掉。';
  } else {
    materialStatus.textContent = '磨砂 · CSS 背景模糊。手机发热或掉帧时用它。';
  }

  app.classList.toggle('is-frosted', material !== 'liquid' || !canRefract);
}

function setMaterial(next) {
  if (next === 'liquid' && !canRefract) next = 'frosted';
  if (next === material) return;
  material = next;
  if (material === 'liquid') {
    syncMaterialUI();
    refreshGlass();
  } else {
    detachAll();
    syncMaterialUI();
  }
}

for (const button of materialButtons) {
  button.addEventListener('click', () => setMaterial(button.dataset.materialOption));
}

/* ---------- 主题对比 ---------- */

const THEME_COLORS = {
  ink: '#1d2124',
  silver: '#eef1f3',
};

function syncThemeUI() {
  for (const button of themeButtons) {
    const active = button.dataset.themeOption === themeMode;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-checked', String(active));
  }
}

function setTheme(next) {
  if (next !== 'ink' && next !== 'silver') return;
  if (next === themeMode) return;
  themeMode = next;

  if (themeMode === 'ink') root.dataset.theme = 'ink';
  else root.removeAttribute('data-theme');

  if (metaThemeColor) metaThemeColor.content = THEME_COLORS[themeMode];
  viewer?.refreshTheme();
  syncThemeUI();

  // 浅色和深色的玻璃边参数不同,重新挂一次折射
  if (material === 'liquid') {
    detachAll();
    requestAnimationFrame(refreshGlass);
  }
}

for (const button of themeButtons) {
  button.addEventListener('click', () => setTheme(button.dataset.themeOption));
}

/* ---------- 状态文字 ---------- */

function updateStatus() {
  if (!viewer) {
    status.textContent = '这台设备不支持 3D 预览 · 样稿界面仍可查看';
    return;
  }
  if (activeTab !== '透视') {
    status.textContent = `样稿只演示主页面;${activeTab}沿用正式页面`;
    return;
  }
  status.textContent = xrayOn
    ? '样稿 · 教学样板 · X 光透视 · 拖动旋转'
    : '样稿 · 教学样板 · 拖动旋转 · 双指缩放';
}

/* ---------- 顶栏:X 光 ---------- */

xrayButton.addEventListener('click', () => {
  xrayOn = !xrayOn;
  xrayButton.setAttribute('aria-pressed', String(xrayOn));
  viewer?.setXray(xrayOn);
  updateStatus();
});

if (!viewer) xrayButton.disabled = true;

/* ---------- 剖切条 ---------- */

function updateSectionOutput() {
  const limit = limits[activeAxis];
  const value = Number(sectionRange.value);
  positions[activeAxis] = value;
  sectionLabel.textContent = limit.label;
  sectionValue.textContent = `${value.toFixed(2)} m`;

  const span = limit.max - limit.min;
  const percent = span > 0 ? ((value - limit.min) / span) * 100 : 0;
  sectionRange.style.setProperty('--fill', `${percent}%`);
}

function syncSectionRange() {
  const limit = limits[activeAxis];
  sectionRange.min = String(limit.min);
  sectionRange.max = String(limit.max);
  sectionRange.step = String(limit.step);
  sectionRange.value = String(positions[activeAxis]);
  updateSectionOutput();
}

function selectAxis(axis) {
  if (!limits[axis]) return;
  activeAxis = axis;
  for (const tab of sectionTabs) {
    const active = tab.dataset.axis === axis;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  }
  syncSectionRange();
  viewer?.setSection(true, axis, positions[axis]);
}

for (const tab of sectionTabs) {
  tab.addEventListener('click', () => selectAxis(tab.dataset.axis));
}

sectionRange.addEventListener('input', () => {
  updateSectionOutput();
  viewer?.setSection(true, activeAxis, positions[activeAxis]);
});

function setSectionOpen(open) {
  if (open === sectionOpen) return;
  sectionOpen = open;
  sectionPanel.hidden = !open;
  sectionButton.setAttribute('aria-pressed', String(open));
  app.classList.toggle('is-section-open', open);

  if (open) {
    if (sheetOpen) closeSheet();
    syncSectionRange();
    viewer?.setSection(true, activeAxis, positions[activeAxis]);
    requestAnimationFrame(() => attachGlass(sectionPanel));
  } else {
    detachGlass(sectionPanel);
    viewer?.setSection(false);
  }
}

sectionButton.addEventListener('click', () => setSectionOpen(!sectionOpen));

/* ---------- 底部导航 ---------- */

function syncTabThumb() {
  const active = tabButtons.find((tab) => tab.classList.contains('is-active'));
  if (!active) return;
  tabThumb.style.width = `${active.offsetWidth}px`;
  tabThumb.style.transform = `translate3d(${active.offsetLeft}px, 0, 0)`;
  tabs.classList.add('is-ready');
}

function setActiveTab(tab) {
  activeTab = tab.dataset.tab || '透视';
  for (const item of tabButtons) {
    const active = item === tab;
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-selected', String(active));
  }
  syncTabThumb();
  updateStatus();
}

for (const tab of tabButtons) {
  tab.addEventListener('click', () => setActiveTab(tab));
}

window.addEventListener('resize', () => {
  syncTabThumb();
});

window.addEventListener('orientationchange', () => {
  window.setTimeout(syncTabThumb, 240);
});

/* ---------- 设置面板 ---------- */

let sheetFocusTimer = 0;

function openSheet() {
  if (sheetOpen) return;
  if (sectionOpen) setSectionOpen(false);
  sheetOpen = true;
  sheetLayer.hidden = false;
  app.classList.add('is-sheet-open');
  settingsButton.setAttribute('aria-expanded', 'true');

  requestAnimationFrame(() => {
    sheetLayer.classList.add('is-open');
    settingsSheet.focus({ preventScroll: true });
  });

  window.clearTimeout(sheetFocusTimer);
  sheetFocusTimer = window.setTimeout(() => {
    if (sheetOpen) attachGlass(settingsSheet);
  }, 500);
}

function closeSheet() {
  if (!sheetOpen) return;
  sheetOpen = false;
  sheetLayer.classList.remove('is-open');
  app.classList.remove('is-sheet-open');
  settingsButton.setAttribute('aria-expanded', 'false');
  detachGlass(settingsSheet);

  window.clearTimeout(sheetFocusTimer);
  window.setTimeout(() => {
    if (!sheetOpen) sheetLayer.hidden = true;
  }, 470);

  settingsButton.focus({ preventScroll: true });
}

settingsButton.addEventListener('click', () => {
  if (sheetOpen) closeSheet();
  else openSheet();
});

for (const button of document.querySelectorAll('[data-close-sheet]')) {
  button.addEventListener('click', closeSheet);
}

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (sheetOpen) closeSheet();
  else if (sectionOpen) setSectionOpen(false);
});

/* ---------- 页面隐藏时停掉折射 ---------- */

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    detachAll();
  } else if (material === 'liquid') {
    refreshGlass();
  }
});

window.addEventListener('pagehide', detachAll);

/* ---------- 启动 ---------- */

syncThemeUI();
syncMaterialUI();
syncTabThumb();
updateStatus();

requestAnimationFrame(() => {
  syncTabThumb();
  if (material === 'liquid') refreshGlass();
});

if (document.fonts?.ready) {
  document.fonts.ready.then(syncTabThumb).catch(() => {});
}
