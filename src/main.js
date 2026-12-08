import './theme.css';
import './app.css';
import { initLiquidGlass, refreshLiquidGlassTheme } from './liquid-glass.js';
import { initViewer } from './viewer.js';

const root = document.documentElement;
const appShell = document.querySelector('.app');
const statusLine = document.querySelector('#stage-status');
const tabsBar = document.querySelector('.tabs');
const tabThumb = document.querySelector('.tab-thumb');
const tabs = Array.from(document.querySelectorAll('.tab'));
const settingsButton = document.querySelector('#settings-button');
const xrayToggle = document.querySelector('#xray-toggle');
const sectionToggle = document.querySelector('#section-toggle');
const sectionPanel = document.querySelector('#section-panel');
const sectionTabs = Array.from(document.querySelectorAll('[data-section-axis]'));
const sectionRange = document.querySelector('#section-range');
const sectionValue = document.querySelector('#section-value');
const sectionLabel = document.querySelector('#section-label');
const roamPad = document.querySelector('#roam-pad');
const roamKnob = document.querySelector('#roam-knob');
const roamHud = document.querySelector('#roam-hud');
const roamViewButtons = Array.from(document.querySelectorAll('[data-roam-view]'));
const roamExit = document.querySelector('#roam-exit');
const rotateHint = document.querySelector('#rotate-hint');
const roamPortraitDismiss = document.querySelector('#roam-portrait-dismiss');
const settingsLayer = document.querySelector('#settings-layer');
const sheet = settingsLayer?.querySelector('.sheet');
const themeOptions = Array.from(document.querySelectorAll('[data-theme-option]'));
const fontOptions = Array.from(document.querySelectorAll('[data-font-option]'));
const glassInputs = Array.from(document.querySelectorAll('[data-glass-setting]'));
const glassOutputs = Array.from(document.querySelectorAll('[data-glass-output]'));
const resetGlassButton = document.querySelector('[data-reset-glass]');
const themeMeta = document.querySelector('meta[name="theme-color"]');
const sheetTitle = document.querySelector('#sheet-title');
const settingsMenuView = document.querySelector('[data-settings-view="menu"]');
const appearanceView = document.querySelector('[data-settings-view="appearance"]');
const appearanceBack = document.querySelector('[data-appearance-back]');
const appearanceEntry = document.querySelector('[data-open-appearance]');

const THEME_KEY = 'bimxray-theme';
const FONT_KEY = 'bimxray-font';
const GLASS_KEY = 'bimxray-glass';

const GLASS_DEFAULTS = {
  frostOpacity: 0.8,
  frostBlur: 16,
  liquidOpacity: null, // null = 跟随当前主题的默认值
  liquidBlur: 16,
};

let glassState = { ...GLASS_DEFAULTS };

let viewer = null;
let xrayOn = false;
let sectionOn = false;
let sectionAxis = 'y';
let sectionLimits = null;
let sectionPositions = {};
let sectionHideTimer = 0;

const modeStatus = {
  透视: '教学样板 · 拖动旋转 · 双指缩放',
  漫游: '教学样板 · 摇杆走动 · 拖动转头',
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

function activeStatusText() {
  const tab = getActiveTab();
  const mode = tab?.dataset.mode;
  if (mode === '透视' && xrayOn) {
    return '教学样板 · X 光透视 · 拖动旋转';
  }
  if (mode === '漫游' && xrayOn) {
    return '教学样板 · X 光透视 · 摇杆走动';
  }
  return modeStatus[mode] ?? '';
}

function setActiveTab(activeTab) {
  tabs.forEach((tab) => {
    const isActive = tab === activeTab;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });

  setRoamMode(activeTab?.dataset.mode === '漫游');

  if (statusLine) {
    statusLine.textContent = activeStatusText();
  }

  moveThumb(activeTab, true);
}

function setXray(on) {
  if (!viewer) return;
  xrayOn = on;
  xrayToggle?.setAttribute('aria-pressed', String(on));
  viewer?.setXray(on);
  if (statusLine) statusLine.textContent = activeStatusText();
}

xrayToggle?.addEventListener('click', () => setXray(!xrayOn));

/* ---------- 剖切 ---------- */

function sectionValueText(value) {
  return `${value.toFixed(2)} m`;
}

function syncSectionControls() {
  const config = sectionLimits?.[sectionAxis];
  if (!config) return;

  const position = sectionPositions[sectionAxis];

  if (sectionRange) {
    sectionRange.min = String(config.min);
    sectionRange.max = String(config.max);
    sectionRange.step = String(config.step);
    sectionRange.value = String(position);

    const progress = ((position - config.min) / (config.max - config.min)) * 100;
    sectionRange.style.setProperty('--range-progress', `${clamp(progress, 0, 100)}%`);
  }

  if (sectionLabel) sectionLabel.textContent = config.label;
  if (sectionValue) sectionValue.textContent = sectionValueText(position);

  sectionTabs.forEach((tab) => {
    const isActive = tab.dataset.sectionAxis === sectionAxis;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });
}

function applySection() {
  viewer?.setSection(sectionOn, sectionAxis, sectionPositions[sectionAxis]);
  syncSectionControls();
}

function setSection(on) {
  if (!viewer) return;
  sectionOn = on;
  sectionToggle?.setAttribute('aria-pressed', String(on));

  if (sectionPanel) {
    window.clearTimeout(sectionHideTimer);
    if (on) {
      if (sectionPanel.hidden || !sectionPanel.classList.contains('is-visible')) {
        // 先按“收起”状态排一帧,再加类,展开的过渡才会跑
        sectionPanel.classList.remove('is-visible');
        sectionPanel.hidden = false;
        void sectionPanel.offsetWidth;
        sectionPanel.classList.add('is-visible');
      }
    } else {
      sectionPanel.classList.remove('is-visible');
      // 等收起动画走完再 display:none,不然看不到缓动
      sectionHideTimer = window.setTimeout(() => {
        if (!sectionOn) sectionPanel.hidden = true;
      }, 360);
    }
  }

  // 开剖切条时先把摇杆松回中间,避免一直往前走
  if (on) resetRoamPad();

  if (on) {
    applySection();
  } else {
    viewer.setSection(false);
  }
}

sectionToggle?.addEventListener('click', () => setSection(!sectionOn));

sectionTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const axis = tab.dataset.sectionAxis;
    if (!sectionLimits?.[axis]) return;
    sectionAxis = axis;
    syncSectionControls();
    if (sectionOn) viewer?.setSection(true, sectionAxis, sectionPositions[sectionAxis]);
  });
});

sectionRange?.addEventListener('input', () => {
  const value = Number(sectionRange.value);
  if (!Number.isFinite(value)) return;
  sectionPositions[sectionAxis] = value;
  syncSectionControls();
  if (sectionOn) viewer?.setSection(true, sectionAxis, value);
});

/* ---------- 漫游摇杆 ---------- */

let roamPointer = null;

function resetRoamPad() {
  roamPointer = null;
  roamPad?.classList.remove('is-active');
  if (roamKnob) roamKnob.style.transform = '';
  viewer?.setRoamInput(0, 0);
}

function updateRoamPad(event) {
  if (!roamPad || !roamKnob) return;

  const rect = roamPad.getBoundingClientRect();
  const maxOffset = Math.max(1, rect.width / 2 - 28);
  let dx = event.clientX - (rect.left + rect.width / 2);
  let dy = event.clientY - (rect.top + rect.height / 2);

  const distance = Math.hypot(dx, dy);
  if (distance > maxOffset) {
    dx = (dx / distance) * maxOffset;
    dy = (dy / distance) * maxOffset;
  }

  roamKnob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;

  let nx = dx / maxOffset;
  let ny = dy / maxOffset;
  // 中间留一个小死区,手指轻微晃动不会让相机漂
  if (Math.hypot(nx, ny) < 0.14) {
    nx = 0;
    ny = 0;
  }

  viewer?.setRoamInput(-ny, nx);
}

roamPad?.addEventListener('pointerdown', (event) => {
  if (roamPointer !== null) return;
  roamPointer = event.pointerId;
  roamPad.setPointerCapture?.(event.pointerId);
  roamPad.classList.add('is-active');
  updateRoamPad(event);
  event.preventDefault();
});

roamPad?.addEventListener('pointermove', (event) => {
  if (event.pointerId !== roamPointer) return;
  updateRoamPad(event);
  event.preventDefault();
});

function endRoamPad(event) {
  if (event.pointerId !== roamPointer) return;
  resetRoamPad();
}

roamPad?.addEventListener('pointerup', endRoamPad);
roamPad?.addEventListener('pointercancel', endRoamPad);
roamPad?.addEventListener('lostpointercapture', resetRoamPad);

/* ---------- 漫游视角和横屏 ---------- */

let roamView = 'first';
let fullscreenRequested = false;
let portraitDismissed = false;
const portraitQuery = window.matchMedia('(orientation: portrait)');

function syncRoamViewUI() {
  roamViewButtons.forEach((button) => {
    const isActive = button.dataset.roamView === roamView;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-checked', String(isActive));
  });
}

roamViewButtons.forEach((button) => {
  button.addEventListener('click', () => {
    roamView = button.dataset.roamView === 'third' ? 'third' : 'first';
    viewer?.setRoamView(roamView);
    syncRoamViewUI();
  });
});

function syncRotateHint() {
  if (!rotateHint) return;
  const roaming = appShell?.classList.contains('is-roaming');
  const touch = (navigator.maxTouchPoints || 0) > 0;
  const show = Boolean(roaming && touch && portraitQuery.matches && !portraitDismissed);
  rotateHint.hidden = !show;
}

if (portraitQuery.addEventListener) {
  portraitQuery.addEventListener('change', syncRotateHint);
} else {
  portraitQuery.addListener?.(syncRotateHint);
}
window.addEventListener('orientationchange', syncRotateHint);

// 进入漫游时尝试全屏 + 锁定横屏。安卓浏览器支持;不支持就显示“把手机横过来”的提示。
async function enterRoamDisplay() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      fullscreenRequested = Boolean(document.fullscreenElement);
    }
  } catch (error) {}

  try {
    await screen.orientation?.lock?.('landscape');
  } catch (error) {}

  syncRotateHint();
}

function exitRoamDisplay() {
  try {
    screen.orientation?.unlock?.();
  } catch (error) {}

  if (fullscreenRequested && document.fullscreenElement) {
    try {
      const request = document.exitFullscreen?.();
      request?.catch?.(() => {});
    } catch (error) {}
  }
  fullscreenRequested = false;
  syncRotateHint();
}

roamPortraitDismiss?.addEventListener('click', () => {
  portraitDismissed = true;
  syncRotateHint();
});

roamExit?.addEventListener('click', () => {
  const perspectiveTab = tabs.find((tab) => tab.dataset.mode === '透视');
  if (perspectiveTab) setActiveTab(perspectiveTab);
});

function setRoamMode(on) {
  const canRoam = Boolean(viewer);
  const active = on && canRoam;

  if (roamPad) {
    roamPad.hidden = !active;
    if (!active) resetRoamPad();
  }
  if (roamHud) roamHud.hidden = !active;

  appShell?.classList.toggle('is-roaming', active);
  document.body.classList.toggle('is-roaming', active);

  if (active) {
    portraitDismissed = false;
    viewer?.setRoam(true);
    viewer?.setRoamView(roamView);
    syncRoamViewUI();
    enterRoamDisplay();
  } else {
    viewer?.setRoam(false);
    exitRoamDisplay();
  }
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
  // 没有手动改过动态玻璃不透明度时,滑杆显示当前主题的默认值
  syncGlassUI();
}

themeOptions.forEach((option) => {
  option.addEventListener('click', () => applyTheme(option.dataset.themeOption));
});

/* ---------- 字体 ---------- */

function applyFont(name, persist = true) {
  root.classList.toggle('font-round', name === 'round');
  root.classList.toggle('font-serif', name === 'serif');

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

/* ---------- 玻璃外观(毛玻璃 / 动态玻璃) ---------- */

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function loadGlassState() {
  try {
    const saved = JSON.parse(localStorage.getItem(GLASS_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return;

    if (Number.isFinite(saved.frostOpacity)) {
      glassState.frostOpacity = clamp(saved.frostOpacity, 0.2, 1);
    }
    if (Number.isFinite(saved.frostBlur)) {
      glassState.frostBlur = clamp(saved.frostBlur, 0, 32);
    }
    if (Number.isFinite(saved.liquidBlur)) {
      glassState.liquidBlur = clamp(saved.liquidBlur, 0, 32);
    }
    if (Number.isFinite(saved.liquidOpacity)) {
      glassState.liquidOpacity = clamp(saved.liquidOpacity, 0.1, 0.9);
    }
  } catch (error) {}
}

// 没手动调过时,动态玻璃不透明度跟随主题(墨灰主题默认更实一点)
function getLiquidOpacity() {
  if (glassState.liquidOpacity != null) return glassState.liquidOpacity;
  const value = Number.parseFloat(
    getComputedStyle(root).getPropertyValue('--glass-optics-opacity'),
  );
  return Number.isFinite(value) ? value : 0.4;
}

function syncGlassUI() {
  for (const input of glassInputs) {
    const key = input.dataset.glassSetting;
    const isOpacity = key === 'frostOpacity' || key === 'liquidOpacity';
    const value = key === 'liquidOpacity' ? getLiquidOpacity() : glassState[key];
    const displayValue = isOpacity ? Math.round(value * 100) : Math.round(value);
    const nextValue = String(displayValue);

    if (input.value !== nextValue) input.value = nextValue;

    // 滑杆会按 step 取整,显示以它实际采用的值准
    const applied = Number(input.value);
    const min = Number(input.min);
    const max = Number(input.max);
    const progress = max > min ? ((applied - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--range-progress', `${clamp(progress, 0, 100)}%`);

    const output = glassOutputs.find((item) => item.dataset.glassOutput === key);
    if (output) output.textContent = isOpacity ? `${applied}%` : `${applied}px`;
  }
}

let glassRefreshFrame = 0;

function scheduleGlassRefresh() {
  if (glassRefreshFrame) return;
  glassRefreshFrame = requestAnimationFrame(() => {
    glassRefreshFrame = 0;
    refreshLiquidGlassTheme();
  });
}

function applyGlass(persist = true) {
  root.style.setProperty('--frost-opacity', glassState.frostOpacity.toFixed(2));
  root.style.setProperty('--frost-blur', `${glassState.frostBlur}px`);
  root.style.setProperty('--liquid-blur', `${glassState.liquidBlur}px`);

  if (glassState.liquidOpacity == null) {
    // 交还给主题变量
    root.style.removeProperty('--glass-optics-opacity');
  } else {
    root.style.setProperty('--glass-optics-opacity', String(glassState.liquidOpacity));
  }

  if (persist) {
    try {
      localStorage.setItem(GLASS_KEY, JSON.stringify(glassState));
    } catch (error) {}
  }

  syncGlassUI();
  scheduleGlassRefresh();
}

glassInputs.forEach((input) => {
  input.addEventListener('input', () => {
    const key = input.dataset.glassSetting;
    const value = Number(input.value);
    if (!Number.isFinite(value)) return;

    if (key === 'frostOpacity' || key === 'liquidOpacity') {
      glassState[key] = value / 100;
    } else {
      glassState[key] = value;
    }

    applyGlass();
  });
});

resetGlassButton?.addEventListener('click', () => {
  glassState = { ...GLASS_DEFAULTS };
  try {
    localStorage.removeItem(GLASS_KEY);
  } catch (error) {}
  applyGlass(false);
  syncGlassUI();
});

/* ---------- 设置面板 ---------- */

let closeTimer = 0;

function showSettingsMenu() {
  if (!settingsMenuView || !appearanceView) return;
  settingsMenuView.hidden = false;
  appearanceView.hidden = true;
  if (appearanceBack) appearanceBack.hidden = true;
  if (sheetTitle) sheetTitle.textContent = '设置';
  const body = sheet?.querySelector('.sheet-body');
  if (body) body.scrollTop = 0;
}

function showAppearance() {
  if (!settingsMenuView || !appearanceView) return;
  settingsMenuView.hidden = true;
  appearanceView.hidden = false;
  if (appearanceBack) appearanceBack.hidden = false;
  if (sheetTitle) sheetTitle.textContent = '外观与美化';
  const body = sheet?.querySelector('.sheet-body');
  if (body) body.scrollTop = 0;
  appearanceBack?.focus({ preventScroll: true });
}

appearanceEntry?.addEventListener('click', showAppearance);
appearanceBack?.addEventListener('click', showSettingsMenu);

function openSettings() {
  if (!settingsLayer) return;
  showSettingsMenu();
  window.clearTimeout(closeTimer);
  settingsLayer.hidden = false;
  appShell?.classList.add('is-settings-open');

  requestAnimationFrame(() => {
    settingsLayer.classList.add('is-open');
    sheet?.focus({ preventScroll: true });
  });
}

function closeSettings() {
  if (!settingsLayer || settingsLayer.hidden) return;
  settingsLayer.classList.remove('is-open');
  appShell?.classList.remove('is-settings-open');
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
} else {
  sectionLimits = viewer.sectionLimits;
  sectionPositions = {};
  for (const [axis, config] of Object.entries(sectionLimits)) {
    sectionPositions[axis] = config.initial;
  }
  syncSectionControls();
  syncRoamViewUI();
}

const THEMES = ['silver', 'warm', 'mist', 'ink'];
const savedTheme = THEMES.includes(root.dataset.theme) ? root.dataset.theme : 'silver';
const savedFont = root.classList.contains('font-serif')
  ? 'serif'
  : root.classList.contains('font-round')
    ? 'round'
    : 'system';

loadGlassState();
applyTheme(savedTheme, false);
applyFont(savedFont, false);
applyGlass(false);

requestAnimationFrame(() => {
  moveThumb(getActiveTab(), false);
  tabsBar?.classList.add('is-ready');
});

if (document.fonts?.ready) {
  document.fonts.ready.then(() => moveThumb(getActiveTab(), false));
}
