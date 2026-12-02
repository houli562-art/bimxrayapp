import './theme.css';
import './app.css';
import { initLiquidGlass, refreshLiquidGlassTheme } from './liquid-glass.js';
import { initViewer } from './viewer.js';

const root = document.documentElement;
const statusLine = document.querySelector('#stage-status');
const tabsBar = document.querySelector('.tabs');
const tabThumb = document.querySelector('.tab-thumb');
const tabs = Array.from(document.querySelectorAll('.tab'));
const settingsButton = document.querySelector('#settings-button');
const settingsLayer = document.querySelector('#settings-layer');
const sheet = settingsLayer?.querySelector('.sheet');
const themeOptions = Array.from(document.querySelectorAll('[data-theme-option]'));
const fontOptions = Array.from(document.querySelectorAll('[data-font-option]'));
const themeMeta = document.querySelector('meta[name="theme-color"]');

const THEME_KEY = 'bimxray-theme';
const FONT_KEY = 'bimxray-font';

let viewer = null;

const modeStatus = {
  透视: '教学样板 · 拖动旋转 · 双指缩放',
  漫游: '漫游 · 下一步接入',
  扫码: '扫码 · 下一步接入',
  拍照: '拍照 · 下一步接入',
};

function getActiveTab() {
  return tabs.find((tab) => tab.classList.contains('is-active')) || tabs[0];
}

function moveThumb(tab, animate = true) {
  if (!tabThumb || !tabsBar || !tab) return;

  const tabsRect = tabsBar.getBoundingClientRect();
  const tabRect = tab.getBoundingClientRect();
  const offsetX = tabRect.left - tabsRect.left - tabsBar.clientLeft;

  if (!animate) {
    tabThumb.style.transition = 'none';
  }

  tabThumb.style.width = `${tabRect.width}px`;
  tabThumb.style.setProperty('--thumb-x', `${offsetX}px`);

  if (!animate) {
    // 强制浏览器先应用新位置,再恢复过渡,避免入场时从 0 滑一下
    void tabThumb.offsetWidth;
    tabThumb.style.transition = '';
  }
}

function setActiveTab(activeTab) {
  tabs.forEach((tab) => {
    const isActive = tab === activeTab;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });

  if (statusLine) {
    statusLine.textContent = modeStatus[activeTab.dataset.mode] ?? '';
  }

  moveThumb(activeTab, true);
}

tabs.forEach((tab) => {
  tab.addEventListener('click', () => setActiveTab(tab));
});

if (tabsBar) {
  tabsBar.addEventListener('pointerdown', () => {
    tabsBar.classList.add('is-pressing');
  });

  const releasePress = () => tabsBar.classList.remove('is-pressing');
  document.addEventListener('pointerup', releasePress);
  document.addEventListener('pointercancel', releasePress);
  tabsBar.addEventListener('pointerleave', releasePress);

  const reposition = () => moveThumb(getActiveTab(), false);
  new ResizeObserver(reposition).observe(tabsBar);
  window.addEventListener('orientationchange', reposition);
}

/* ---------- 主题色 ---------- */

function updateThemeMeta() {
  if (!themeMeta) return;
  const background = getComputedStyle(root).getPropertyValue('--bg-app').trim();
  if (background) themeMeta.setAttribute('content', background);
}

function applyTheme(name, persist = true) {
  root.dataset.theme = name;

  themeOptions.forEach((option) => {
    const isActive = option.dataset.themeOption === name;
    option.classList.toggle('is-active', isActive);
    option.setAttribute('aria-checked', String(isActive));
  });

  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, name);
    } catch (error) {}
  }

  refreshLiquidGlassTheme();
  viewer?.refreshTheme();
  updateThemeMeta();
}

themeOptions.forEach((option) => {
  option.addEventListener('click', () => applyTheme(option.dataset.themeOption));
});

/* ---------- 字体 ---------- */

function applyFont(name, persist = true) {
  const isRound = name === 'round';
  root.classList.toggle('font-round', isRound);

  fontOptions.forEach((option) => {
    const isActive = option.dataset.fontOption === name;
    option.classList.toggle('is-active', isActive);
    option.setAttribute('aria-checked', String(isActive));
  });

  if (persist) {
    try {
      localStorage.setItem(FONT_KEY, name);
    } catch (error) {}
  }

  // 字体宽度变了,选中块要重新量一次
  requestAnimationFrame(() => moveThumb(getActiveTab(), false));
}

fontOptions.forEach((option) => {
  option.addEventListener('click', () => applyFont(option.dataset.fontOption));
});

/* ---------- 设置面板 ---------- */

let closeTimer = 0;

function openSettings() {
  if (!settingsLayer) return;
  window.clearTimeout(closeTimer);
  settingsLayer.hidden = false;

  requestAnimationFrame(() => {
    settingsLayer.classList.add('is-open');
    sheet?.focus({ preventScroll: true });
  });
}

function closeSettings() {
  if (!settingsLayer || settingsLayer.hidden) return;
  settingsLayer.classList.remove('is-open');
  window.clearTimeout(closeTimer);
  closeTimer = window.setTimeout(() => {
    if (!settingsLayer.classList.contains('is-open')) {
      settingsLayer.hidden = true;
    }
  }, 480);
}

settingsButton?.addEventListener('click', openSettings);

settingsLayer?.querySelectorAll('[data-close-settings]').forEach((button) => {
  button.addEventListener('click', closeSettings);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeSettings();
});

/* ---------- 启动 ---------- */

initLiquidGlass();
viewer = initViewer(document.querySelector('#viewer'));

if (!viewer) {
  modeStatus['透视'] = '这台设备不支持 3D 预览,换个新一点的浏览器试试';
  if (statusLine) statusLine.textContent = modeStatus['透视'];
}

const THEMES = ['silver', 'warm', 'mist', 'ink'];
const savedTheme = THEMES.includes(root.dataset.theme) ? root.dataset.theme : 'silver';
const savedFont = root.classList.contains('font-round') ? 'round' : 'system';
applyTheme(savedTheme, false);
applyFont(savedFont, false);

requestAnimationFrame(() => {
  moveThumb(getActiveTab(), false);
  tabsBar?.classList.add('is-ready');
});

if (document.fonts?.ready) {
  document.fonts.ready.then(() => moveThumb(getActiveTab(), false));
}
