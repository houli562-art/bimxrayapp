import './theme.css';
import './app.css';
import briefingSample from './sample-briefing.json';
import { initLiquidGlass, refreshLiquidGlassTheme } from './liquid-glass.js';
import { initViewer } from './viewer.js';
import {
  buildModelHealth,
  DEFAULT_LOW_CLEARANCE,
  segmentOverlap,
} from './model-health.js';

const root = document.documentElement;
const appShell = document.querySelector('.app');
const statusLine = document.querySelector('#stage-status');
const tabsBar = document.querySelector('.tabs');
const tabThumb = document.querySelector('.tab-thumb');
const tabs = Array.from(document.querySelectorAll('.tab'));
const menuButton = document.querySelector('#menu-button');
const sideMenuLayer = document.querySelector('#side-menu-layer');
const sideMenu = document.querySelector('#side-menu');
const sideMenuCloseButtons = Array.from(document.querySelectorAll('[data-close-side-menu]'));
const settingsEntry = document.querySelector('[data-open-settings]');
const projectName = document.querySelector('#project-name b');
const xrayToggle = document.querySelector('#xray-toggle');
const sectionToggle = document.querySelector('#section-toggle');
const sectionPanel = document.querySelector('#section-panel');
const sectionPeek = document.querySelector('#section-peek');
const sectionPeekText = document.querySelector('#section-peek-text');
const sectionTabs = Array.from(document.querySelectorAll('[data-section-axis]'));
const sectionRange = document.querySelector('#section-range');
const sectionValue = document.querySelector('#section-value');
const sectionLabel = document.querySelector('#section-label');
const zoneFilterToggle = document.querySelector('#zone-filter-toggle');
const zoneFilterOptions = document.querySelector('#zone-filter-options');
const zoneFilterSummary = document.querySelector('#zone-filter-summary');
const zoneFilterTabsWrap = document.querySelector('#zone-filter-tabs');
const zoneFilterNote = document.querySelector('#zone-filter-note');
const zoneFilterButtons = Array.from(document.querySelectorAll('[data-zone-filter]'));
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
const healthSettingsView = document.querySelector('[data-settings-view="health"]');
const settingsBack = document.querySelector('[data-settings-back]');
const appearanceEntry = document.querySelector('[data-open-appearance]');
const healthSettingsEntry = document.querySelector('[data-open-health-settings]');
const lowClearanceRange = document.querySelector('#low-clearance-range');
const lowClearanceOutput = document.querySelector('#low-clearance-output');
const viewerHost = document.querySelector('#viewer');
const pipeCard = document.querySelector('#pipe-card');
const pipeClose = document.querySelector('#pipe-close');
const pipeName = document.querySelector('#pipe-name');
const pipeSystem = document.querySelector('#pipe-system');
const pipeDiameter = document.querySelector('#pipe-diameter');
const pipeElevation = document.querySelector('#pipe-elevation');
const pipeClearance = document.querySelector('#pipe-clearance');
const pipeAlarm = document.querySelector('#pipe-alarm');
const pipeBriefing = document.querySelector('#pipe-briefing');

const briefingLayer = document.querySelector('#briefing-layer');
const briefingPage = briefingLayer?.querySelector('.page');
const briefingBack = document.querySelector('#briefing-back');
const briefingRecordsButton = document.querySelector('#briefing-records');
const briefingName = document.querySelector('#briefing-name');
const briefingSystem = document.querySelector('#briefing-system');
const briefingDiameter = document.querySelector('#briefing-diameter');
const briefingElevation = document.querySelector('#briefing-elevation');
const briefingClearance = document.querySelector('#briefing-clearance');
const briefingAlarm = document.querySelector('#briefing-alarm');
const briefingList = document.querySelector('#briefing-list');
const briefingState = document.querySelector('#briefing-state');

const recordsLayer = document.querySelector('#records-layer');
const recordsPage = recordsLayer?.querySelector('.page');
const recordsBack = document.querySelector('#records-back');
const recordsGo = document.querySelector('#records-go');

const aboutLayer = document.querySelector('#about-layer');
const aboutPage = aboutLayer?.querySelector('.page');
const aboutBack = document.querySelector('#about-back');
const aboutEntry = document.querySelector('[data-open-about]');
const aboutExport = document.querySelector('#about-export');
const aboutExportStatus = document.querySelector('#about-export-status');

const manualLayer = document.querySelector('#manual-layer');
const manualPage = manualLayer?.querySelector('.page');
const manualBack = document.querySelector('#manual-back');
const manualEntry = document.querySelector('[data-open-manual]');

const healthLayer = document.querySelector('#health-layer');
const healthPage = healthLayer?.querySelector('.page');
const healthBack = document.querySelector('#health-back');
const healthEntry = document.querySelector('#health-entry');
const healthSummary = document.querySelector('#health-summary');
const healthTotal = document.querySelector('#health-total');
const healthLowCount = document.querySelector('#health-low-count');
const healthMissingCount = document.querySelector('#health-missing-count');
const healthCollisionCount = document.querySelector('#health-collision-count');
const healthThreshold = document.querySelector('#health-threshold');
const healthCollisionSummary = document.querySelector('#health-collision-summary');
const healthCollisionList = document.querySelector('#health-collision-list');
const healthNamingList = document.querySelector('#health-naming-list');
const healthLowSummary = document.querySelector('#health-low-summary');
const healthLowList = document.querySelector('#health-low-list');
const healthMissingSummary = document.querySelector('#health-missing-summary');
const healthMissingList = document.querySelector('#health-missing-list');
const healthExport = document.querySelector('#health-export');
const healthExportStatus = document.querySelector('#health-export-status');

const THEME_KEY = 'bimxray-theme';
const FONT_KEY = 'bimxray-font';
const GLASS_KEY = 'bimxray-glass';
const LOW_CLEARANCE_KEY = 'bimxray-low-clearance';
const LOW_CLEARANCE_MIN = 1.8;
const LOW_CLEARANCE_MAX = 3;
const LOW_CLEARANCE_STEP = 0.05;

const GLASS_DEFAULTS = {
  frostOpacity: 0.8,
  frostBlur: 16,
  liquidOpacity: null, // null = 跟随当前主题的默认值
  liquidBlur: 16,
};

let glassState = { ...GLASS_DEFAULTS };
let lowClearanceLimit = DEFAULT_LOW_CLEARANCE;
let collisionItems = [];
let collisionState = 'idle'; // idle | busy | ready | error
let collisionRun = 0;

let viewer = null;
let xrayOn = false;
let sectionOn = false;
let sectionAxis = 'y';
let sectionLimits = null;
let sectionPositions = {};
let sectionHideTimer = 0;

// 精细等级筛选(数据来自 public/data/zones.json)
let zonesData = null;
let zoneFilter = 'all';

// 漫游时剖切条闲置一会儿就收成小按钮,不挡视野
const SECTION_PEEK_DELAY = 4000;
let sectionPeekTimer = 0;
let sectionPeekHideTimer = 0;
let sectionPeekHold = false;

// 点选管线后的信息卡
let pipeCardHideTimer = 0;
let selectedPipeDetail = null;

const modeStatus = {
  透视: '教学样板 · 拖动旋转 · 点管线看信息',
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

const ZONE_LABELS = {
  a: '只看 A',
  ab: 'A+B',
  all: '全部',
};

const ZONE_STATUS = {
  a: ZONE_LABELS.a,
  ab: ZONE_LABELS.ab,
};

function withZoneStatus(text) {
  if (!text || !zonesData || zoneFilter === 'all') return text;
  const parts = text.split(' · ');
  if (parts[0] !== '教学样板') return text;
  parts.splice(1, 0, ZONE_STATUS[zoneFilter] || '');
  return parts.filter(Boolean).join(' · ');
}

function activeStatusText() {
  const tab = getActiveTab();
  const mode = tab?.dataset.mode;
  if (mode === '透视' && xrayOn) {
    return withZoneStatus('教学样板 · X 光透视 · 点管线看信息');
  }
  if (mode === '漫游' && xrayOn) {
    return withZoneStatus('教学样板 · X 光透视 · 摇杆走动');
  }
  return withZoneStatus(modeStatus[mode] ?? '');
}

function setActiveTab(activeTab) {
  deselectPipe();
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

function isRoamingNow() {
  return Boolean(appShell?.classList.contains('is-roaming'));
}

function clearSectionPeekTimers() {
  window.clearTimeout(sectionPeekTimer);
  window.clearTimeout(sectionPeekHideTimer);
  sectionPeekTimer = 0;
  sectionPeekHideTimer = 0;
}

function hideSectionPeek() {
  if (!sectionPeek) return;
  sectionPeek.classList.remove('is-visible');
  sectionPeek.hidden = true;
}

function showSectionPanel() {
  if (!sectionPanel) return;
  // 先按“收起”状态排一帧,再加类,展开的过渡才会跑
  sectionPanel.classList.remove('is-visible');
  sectionPanel.hidden = false;
  void sectionPanel.offsetWidth;
  sectionPanel.classList.add('is-visible');
}

function activeSectionTabText() {
  return (
    sectionTabs.find((tab) => tab.dataset.sectionAxis === sectionAxis)?.textContent.trim() || ''
  );
}

function startSectionPeekTimer() {
  window.clearTimeout(sectionPeekTimer);
  sectionPeekTimer = 0;
  if (!sectionOn || !isRoamingNow() || sectionPeekHold) return;
  if (!sectionPanel || sectionPanel.hidden || !sectionPanel.classList.contains('is-visible')) return;
  sectionPeekTimer = window.setTimeout(peekSectionPanel, SECTION_PEEK_DELAY);
}

function peekSectionPanel() {
  if (!sectionOn || !isRoamingNow() || !sectionPanel || !sectionPeek) return;
  if (sectionPanel.hidden) return;

  if (sectionPeekText) {
    sectionPeekText.textContent = `剖切 · ${activeSectionTabText()} ${sectionValueText(sectionPositions[sectionAxis])}`;
  }
  sectionPanel.classList.remove('is-visible');
  sectionPeek.hidden = false;
  void sectionPeek.offsetWidth;
  sectionPeek.classList.add('is-visible');

  // 面板收起动画走完再隐藏,剖面本身保持切开
  sectionPeekHideTimer = window.setTimeout(() => {
    if (sectionOn) sectionPanel.hidden = true;
  }, 360);

  if (sectionPanel.contains(document.activeElement)) {
    sectionPeek.focus({ preventScroll: true });
  }
}

function unpeekSectionPanel() {
  clearSectionPeekTimers();
  hideSectionPeek();
  if (!sectionOn) return;
  showSectionPanel();
  startSectionPeekTimer();
}

sectionPanel?.addEventListener('pointerdown', () => {
  sectionPeekHold = true;
  window.clearTimeout(sectionPeekTimer);
});

sectionPanel?.addEventListener('input', startSectionPeekTimer);
sectionPanel?.addEventListener('keydown', startSectionPeekTimer);
sectionPeek?.addEventListener('click', unpeekSectionPanel);

window.addEventListener('pointerup', () => {
  if (!sectionPeekHold) return;
  sectionPeekHold = false;
  startSectionPeekTimer();
});

window.addEventListener('pointercancel', () => {
  if (!sectionPeekHold) return;
  sectionPeekHold = false;
  startSectionPeekTimer();
});

function setSection(on) {
  if (!viewer) return;
  sectionOn = on;
  sectionToggle?.setAttribute('aria-pressed', String(on));

  if (sectionPanel) {
    window.clearTimeout(sectionHideTimer);
    clearSectionPeekTimers();
    if (on) {
      hideSectionPeek();
      if (sectionPanel.hidden || !sectionPanel.classList.contains('is-visible')) {
        showSectionPanel();
      }
    } else {
      sectionPeekHold = false;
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
    deselectPipe();
    applySection();
    startSectionPeekTimer();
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

/* ---------- 精细等级筛选 ---------- */

function syncZoneFilterButtons() {
  zoneFilterButtons.forEach((button) => {
    const active = button.dataset.zoneFilter === zoneFilter;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function syncZoneFilterSummary() {
  if (!zoneFilterSummary) return;
  zoneFilterSummary.textContent = zonesData
    ? ZONE_LABELS[zoneFilter] || ZONE_LABELS.all
    : '尚未设置区域';
}

function setZoneOptionsOpen(open) {
  if (!zoneFilterToggle || !zoneFilterOptions) return;
  zoneFilterToggle.setAttribute('aria-expanded', String(open));
  zoneFilterOptions.hidden = !open;
}

function setZoneFilter(mode) {
  if (!zonesData) return;
  zoneFilter = mode === 'a' || mode === 'ab' ? mode : 'all';
  syncZoneFilterButtons();
  syncZoneFilterSummary();
  viewer?.setZoneFilter(zoneFilter);
  if (statusLine) statusLine.textContent = activeStatusText();
}

function applyProjectName(name) {
  if (!projectName || typeof name !== 'string') return;
  const trimmed = name.trim();
  if (!trimmed) return;
  projectName.textContent = trimmed;
  projectName.closest('#project-name')?.setAttribute('title', trimmed);
}

async function loadZones() {
  if (!viewer) return;
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/zones.json`, {
      cache: 'no-cache',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const zones = Array.isArray(data?.zones) ? data.zones : [];
    if (!zones.length) throw new Error('没有区域数据');

    zonesData = data;
    viewer.setZoneLevels(zones);
    applyProjectName(data.model);
    if (zoneFilterTabsWrap) zoneFilterTabsWrap.hidden = false;
    if (zoneFilterNote) zoneFilterNote.hidden = true;
    setZoneFilter('all');
    if (healthLayer && !healthLayer.hidden) renderHealthPage();
  } catch (error) {
    // 没有区域数据时只提示,不报错,也不影响模型原来的显示
    console.warn('[zones] 尚未设置区域', error);
    zonesData = null;
    viewer?.setZoneLevels(null);
    if (zoneFilterTabsWrap) zoneFilterTabsWrap.hidden = true;
    if (zoneFilterNote) zoneFilterNote.hidden = false;
    syncZoneFilterSummary();
    if (statusLine) statusLine.textContent = activeStatusText();
  }
}

zoneFilterToggle?.addEventListener('click', () => {
  const open = zoneFilterToggle.getAttribute('aria-expanded') !== 'true';
  setZoneOptionsOpen(open);
});

zoneFilterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    setZoneFilter(button.dataset.zoneFilter);
    setZoneOptionsOpen(false);
  });
});

/* ---------- 点选管线:读类型 / 管径 / 标高 / 净高 ---------- */

function formatMeters(value) {
  return Number.isFinite(value) ? `${value.toFixed(2)} m` : '';
}

function setPipeValue(el, text) {
  if (!el) return;
  const missing = !text;
  el.textContent = missing ? '资料里没有' : text;
  el.classList.toggle('is-missing', missing);
}

function renderPipeCard(detail) {
  if (pipeName) pipeName.textContent = detail.name || '未命名管线';
  setPipeValue(pipeSystem, detail.system);
  setPipeValue(pipeDiameter, formatMeters(detail.diameter));
  setPipeValue(pipeElevation, formatMeters(detail.elevation));

  const hasClearance = Number.isFinite(detail.clearance);
  setPipeValue(pipeClearance, formatMeters(detail.clearance));
  const low = hasClearance && Boolean(detail.low);
  pipeClearance?.classList.toggle('is-low', low);
  if (pipeAlarm) {
    pipeAlarm.hidden = !low;
    pipeAlarm.textContent =
      low && Number.isFinite(detail.lowLimit) ? `低于 ${detail.lowLimit.toFixed(2)} m` : '';
  }
}

function openPipeCard(detail) {
  if (!pipeCard) return;
  window.clearTimeout(pipeCardHideTimer);
  renderPipeCard(detail);
  // 和剖切条一样:先排一帧“收起”状态,再加类,展开才有缓动
  pipeCard.classList.remove('is-visible');
  pipeCard.hidden = false;
  void pipeCard.offsetWidth;
  pipeCard.classList.add('is-visible');
}

function closePipeCard() {
  if (!pipeCard || pipeCard.hidden) return;
  pipeCard.classList.remove('is-visible');
  window.clearTimeout(pipeCardHideTimer);
  pipeCardHideTimer = window.setTimeout(() => {
    if (!pipeCard.classList.contains('is-visible')) pipeCard.hidden = true;
  }, 360);
}

function deselectPipe() {
  selectedPipeDetail = null;
  closePipeCard();
  closeBriefingPage();
  viewer?.clearSelection?.();
}

viewerHost?.addEventListener('pipepick', (event) => {
  const detail = event.detail;
  if (!detail) {
    deselectPipe();
    return;
  }
  selectedPipeDetail = detail;
  // 信息卡和剖切条占同一个位置,选中管线时先把剖切条收起来
  if (sectionOn) setSection(false);
  openPipeCard(detail);
});

pipeClose?.addEventListener('click', deselectPipe);

/* ---------- 交底卡 / 交底记录(示例页) ---------- */

function openPageLayer(layer, page, focusTarget) {
  if (!layer) return;
  layer.hidden = false;
  void layer.offsetWidth;
  layer.classList.add('is-open');
  (focusTarget || page)?.focus({ preventScroll: true });
}

function closePageLayer(layer, restoreFocus) {
  if (!layer || layer.hidden) return;
  layer.classList.remove('is-open');
  window.setTimeout(() => {
    if (!layer.classList.contains('is-open')) layer.hidden = true;
  }, 460);
  restoreFocus?.focus?.({ preventScroll: true });
}

function renderBriefingRules(system) {
  if (!briefingList) return;
  const rules = briefingSample.rules?.[system];
  const items = Array.isArray(rules) && rules.length ? rules : null;
  briefingList.replaceChildren();

  if (!items) {
    const item = document.createElement('li');
    item.className = 'is-missing';
    item.textContent = briefingSample.fallback || '资料里没有这条管线的交底要点。';
    briefingList.append(item);
    return;
  }

  for (const rule of items) {
    const item = document.createElement('li');
    item.textContent = rule;
    briefingList.append(item);
  }
}

function renderBriefingPage(detail) {
  if (briefingName) briefingName.textContent = detail.name || '未命名管线';
  setPipeValue(briefingSystem, detail.system);
  setPipeValue(briefingDiameter, formatMeters(detail.diameter));
  setPipeValue(briefingElevation, formatMeters(detail.elevation));

  const hasClearance = Number.isFinite(detail.clearance);
  setPipeValue(briefingClearance, formatMeters(detail.clearance));
  const low = hasClearance && Boolean(detail.low);
  briefingClearance?.classList.toggle('is-low', low);
  if (briefingAlarm) {
    briefingAlarm.hidden = !low;
    briefingAlarm.textContent =
      low && Number.isFinite(detail.lowLimit) ? `低于 ${detail.lowLimit.toFixed(2)} m` : '';
  }

  renderBriefingRules(detail.system);
  if (briefingState) briefingState.textContent = briefingSample.status || '资料里没有';
}

function normalizeLowClearance(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return DEFAULT_LOW_CLEARANCE;
  const clamped = Math.min(LOW_CLEARANCE_MAX, Math.max(LOW_CLEARANCE_MIN, number));
  return Number((Math.round(clamped / LOW_CLEARANCE_STEP) * LOW_CLEARANCE_STEP).toFixed(2));
}

function readLowClearance() {
  try {
    const raw = localStorage.getItem(LOW_CLEARANCE_KEY);
    if (raw === null) return DEFAULT_LOW_CLEARANCE;
    return normalizeLowClearance(raw);
  } catch (error) {
    return DEFAULT_LOW_CLEARANCE;
  }
}

function refreshSelectedPipeThreshold() {
  if (!selectedPipeDetail) return;
  const clearance = selectedPipeDetail.clearance;
  selectedPipeDetail = {
    ...selectedPipeDetail,
    low: Number.isFinite(clearance) && clearance < lowClearanceLimit,
    lowLimit: lowClearanceLimit,
  };
  if (pipeCard && !pipeCard.hidden) renderPipeCard(selectedPipeDetail);
  if (briefingLayer && !briefingLayer.hidden) renderBriefingPage(selectedPipeDetail);
}

function zoneName(zoneId) {
  if (!zoneId) return '';
  const zone = zonesData?.zones?.find((item) => item.id === zoneId);
  return zone?.name || '';
}

function appendHealthEmpty(list, text) {
  if (!list) return;
  const item = document.createElement('li');
  item.className = 'health-empty';
  item.textContent = text;
  list.append(item);
}

function appendHealthItem(list, { title, meta, issue, value, alarm = false }) {
  if (!list) return;
  const item = document.createElement('li');
  item.className = 'about-item health-item';

  const heading = document.createElement('h4');
  heading.textContent = title;
  if (value) {
    const amount = document.createElement('span');
    amount.className = alarm ? 'health-value is-alarm' : 'health-value';
    amount.textContent = value;
    heading.append(amount);
  }
  item.append(heading);

  const detail = document.createElement('p');
  detail.textContent = meta;
  item.append(detail);

  if (issue) {
    const note = document.createElement('p');
    note.className = 'health-issue';
    note.textContent = issue;
    item.append(note);
  }

  list.append(item);
}

function yieldToUi() {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

async function loadCollisionItems() {
  if (collisionState === 'busy' || collisionState === 'ready') return;
  collisionState = 'busy';
  renderCollisionSection(true);
  const run = ++collisionRun;
  // 先让画面把“正在检查”画出来,再开始切段和比较
  await yieldToUi();
  const pipes = viewer?.getCollisionPipes?.() || [];
  const found = new Map();
  let checked = 0;

  try {
    // 管线多的时候分批让出主线程,手机上不会一直转圈卡住
    for (let i = 0; i < pipes.length; i += 1) {
      const a = pipes[i];
      if (!a?.segments?.length) continue;

      for (let j = i + 1; j < pipes.length; j += 1) {
        const b = pipes[j];
        if (!b?.segments?.length) continue;
        // 同一系统内部的弯头、三通、阀门是正常连接,不报
        if (a.system && b.system && a.system === b.system) continue;

        for (const segmentA of a.segments) {
          for (const segmentB of b.segments) {
            const overlap = segmentOverlap(segmentA, segmentB);
            checked += 1;
            if (overlap) {
              const key = [a.id, b.id].sort().join('|');
              const previous = found.get(key);
              if (!previous || overlap.volume > previous.volume) {
                found.set(key, { key, a, b, point: overlap.center, volume: overlap.volume });
              }
            }

            if (checked % 300 === 0) {
              await yieldToUi();
              if (run !== collisionRun) return;
            }
          }
        }
      }
    }

    collisionItems = [...found.values()].sort((left, right) => right.volume - left.volume);
    collisionState = 'ready';
  } catch (error) {
    console.warn('[collision] 疑似碰撞检查没有完成', error);
    collisionState = 'error';
  }

  if (run === collisionRun && healthLayer && !healthLayer.hidden) renderHealthPage();
}

function renderCollisionSection(hasViewer) {
  if (healthCollisionCount) {
    if (!hasViewer) healthCollisionCount.textContent = '--';
    else if (collisionState === 'ready') healthCollisionCount.textContent = String(collisionItems.length);
    else healthCollisionCount.textContent = '…';
  }

  if (healthCollisionSummary) {
    if (!hasViewer) {
      healthCollisionSummary.textContent = '读不到模型，暂时不能检查碰撞。';
    } else if (collisionState === 'busy') {
      healthCollisionSummary.textContent = '正在检查，手机上可能要等几秒。';
    } else if (collisionState === 'error') {
      healthCollisionSummary.textContent = '这次没有检查完，返回后重新打开模型体检再试一次。';
    } else if (collisionState !== 'ready') {
      healthCollisionSummary.textContent = '还没有检查。';
    } else if (collisionItems.length === 0) {
      healthCollisionSummary.textContent = '没有发现不同系统管线之间的疑似碰撞。';
    } else {
      healthCollisionSummary.textContent =
        `发现 ${collisionItems.length} 处。包围盒是粗算，贴着或相交都会报，全部是疑似，需要人工复核。`;
    }
  }

  if (!healthCollisionList) return;
  healthCollisionList.replaceChildren();
  if (!hasViewer || collisionState !== 'ready' || collisionItems.length === 0) return;

  for (const item of collisionItems) {
    const listItem = document.createElement('li');
    listItem.className = 'about-item health-item health-collision-item';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'health-collision';
    button.dataset.collisionKey = item.key;

    const heading = document.createElement('h4');
    const names = document.createElement('span');
    names.textContent = `${item.a.name || '未命名管线'} × ${item.b.name || '未命名管线'}`;
    const value = document.createElement('span');
    value.className = 'health-value';
    value.textContent = '疑似';
    heading.append(names, value);

    const meta = document.createElement('p');
    meta.textContent = `${item.a.system || '资料里没有'} / ${item.b.system || '资料里没有'}`;

    const hint = document.createElement('p');
    hint.className = 'health-action-hint';
    hint.textContent = '点一下在模型里定位';

    button.append(heading, meta, hint);
    listItem.append(button);
    healthCollisionList.append(listItem);
  }
}

function renderHealthPage() {
  if (!healthLayer) return;

  const records = viewer?.getPipeRecords?.() || [];
  const report = buildModelHealth(records, lowClearanceLimit);
  const hasViewer = Boolean(viewer?.getPipeRecords);

  if (healthTotal) healthTotal.textContent = hasViewer ? String(report.total) : '--';
  if (healthLowCount) {
    healthLowCount.textContent = hasViewer ? String(report.lowClearance.count) : '--';
    healthLowCount.classList.toggle('is-alarm', hasViewer && report.lowClearance.count > 0);
  }
  if (healthMissingCount) {
    healthMissingCount.textContent = hasViewer ? String(report.missing.count) : '--';
  }
  renderCollisionSection(hasViewer);
  if (hasViewer && collisionState === 'idle') loadCollisionItems();
  if (healthThreshold) healthThreshold.textContent = `${report.threshold.toFixed(2)} m`;

  if (healthNamingList) {
    healthNamingList.replaceChildren();
    if (!hasViewer) {
      appendHealthEmpty(healthNamingList, '这台设备不支持 3D 预览，读不到构件。');
    } else if (report.naming.count === 0) {
      appendHealthEmpty(healthNamingList, '所有构件的名称和系统都能识别。');
    } else {
      for (const item of report.naming.items) {
        appendHealthItem(healthNamingList, {
          title: item.record.name || '未命名管线',
          meta: `系统：${item.record.system || '资料里没有'} · 类型：${item.record.type || '资料里没有'}`,
          issue: `问题：${item.issues.join('、')}`,
        });
      }
    }
  }

  if (healthLowList) {
    healthLowList.replaceChildren();
    if (!hasViewer) {
      appendHealthEmpty(healthLowList, '读不到模型，暂时不能检查净高。');
    } else if (report.lowClearance.count > 0) {
      for (const item of report.lowClearance.items) {
        const zone = zoneName(item.record.zoneId);
        appendHealthItem(healthLowList, {
          title: item.record.name || '未命名管线',
          meta: [item.record.system || '资料里没有', zone].filter(Boolean).join(' · '),
          issue: `低于 ${report.threshold.toFixed(2)} m`,
          value: `${item.clearance.toFixed(2)} m`,
          alarm: true,
        });
      }
    }
  }

  if (healthLowSummary) {
    if (!hasViewer) healthLowSummary.textContent = '';
    else if (report.lowClearance.count === 0) {
      healthLowSummary.textContent = `没有低于 ${report.threshold.toFixed(2)} m 的点位。`;
    } else {
      const lowest = report.lowClearance.items[0].clearance;
      healthLowSummary.textContent =
        `共 ${report.lowClearance.count} 处，最低 ${lowest.toFixed(2)} m。`;
    }
  }

  if (healthMissingList) {
    healthMissingList.replaceChildren();
    if (!hasViewer) {
      appendHealthEmpty(healthMissingList, '读不到模型，暂时不能检查属性。');
    } else if (report.missing.count > 0) {
      for (const item of report.missing.items) {
        appendHealthItem(healthMissingList, {
          title: item.record.name || '未命名管线',
          meta: `系统：${item.record.system || '资料里没有'} · 类型：${item.record.type || '资料里没有'}`,
          issue: `缺：${item.fields.join('、')}`,
        });
      }
    }
  }

  if (healthMissingSummary) {
    if (!hasViewer) {
      healthMissingSummary.textContent = '';
    } else {
      const parts = Object.entries(report.missing.byField)
        .map(([field, count]) => `${field} ${count} 根`);
      healthMissingSummary.textContent = parts.length ? parts.join(' · ') : '没有缺失属性。';
    }
  }
}

function syncHealthSummary() {
  if (!healthSummary) return;
  if (!viewer?.getPipeRecords) {
    healthSummary.textContent = '--';
    return;
  }
  const report = buildModelHealth(viewer.getPipeRecords(), lowClearanceLimit);
  healthSummary.textContent = `低净高 ${report.lowClearance.count}`;
}

function applyLowClearance(value, persist = true) {
  lowClearanceLimit = normalizeLowClearance(value);

  if (lowClearanceRange) lowClearanceRange.value = String(lowClearanceLimit);
  if (lowClearanceOutput) lowClearanceOutput.textContent = `${lowClearanceLimit.toFixed(2)} m`;
  viewer?.setLowClearanceLimit?.(lowClearanceLimit);

  if (persist) {
    try {
      localStorage.setItem(LOW_CLEARANCE_KEY, String(lowClearanceLimit));
    } catch (error) {}
  }

  refreshSelectedPipeThreshold();
  syncHealthSummary();
  if (healthLayer && !healthLayer.hidden) renderHealthPage();
}

function openHealthPage() {
  setHealthExportStatus('');
  if (collisionState === 'error') collisionState = 'idle';
  renderHealthPage();
  openPageLayer(healthLayer, healthPage, healthBack);
}

function closeHealthPage() {
  closePageLayer(healthLayer, menuButton);
}

function openBriefingPage() {
  if (!selectedPipeDetail) return;
  renderBriefingPage(selectedPipeDetail);
  openPageLayer(briefingLayer, briefingPage, briefingBack);
}

function closeBriefingPage() {
  closePageLayer(briefingLayer, pipeBriefing);
  closePageLayer(recordsLayer);
}

function openRecordsPage() {
  openPageLayer(recordsLayer, recordsPage, recordsBack);
}

function closeRecordsPage() {
  closePageLayer(recordsLayer, briefingRecordsButton);
}

function openAboutPage() {
  setAboutExportStatus('');
  openPageLayer(aboutLayer, aboutPage, aboutBack);
}

function closeAboutPage() {
  closePageLayer(aboutLayer, menuButton);
}

function setAboutExportStatus(text) {
  if (aboutExportStatus) aboutExportStatus.textContent = text || '';
}

function buildAboutPrintSheet() {
  const sheet = document.createElement('div');
  sheet.className = 'about-print-sheet';
  sheet.setAttribute('aria-hidden', 'true');

  const heading = document.createElement('h1');
  heading.textContent = '项目说明';
  const subtitle = document.createElement('p');
  subtitle.className = 'about-print-sub';
  subtitle.textContent = '透视筑检 · 隐蔽工程透视与现场交底工具';
  sheet.append(heading, subtitle);

  const source = aboutLayer?.querySelector('.page-body');
  if (source) {
    const clone = source.cloneNode(true);
    clone.querySelector('.about-export')?.remove();
    sheet.append(...clone.childNodes);
  }
  return sheet;
}

async function saveSheetAsPdf(sheet, filename) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);

  if (document.fonts?.ready) await document.fonts.ready;
  document.body.append(sheet);

  try {
    const scale = 2;
    const sheetRect = sheet.getBoundingClientRect();
    // 记下每一节的起始位置,分页时尽量从节的缝隙切开,不把一段话拦腰截断。
    const sectionBreaks = Array.from(sheet.querySelectorAll('.about-section'))
      .map((section) => (section.getBoundingClientRect().top - sheetRect.top) * scale)
      .filter((position) => position > 0)
      .sort((a, b) => a - b);

    const canvas = await html2canvas(sheet, {
      scale,
      backgroundColor: '#ffffff',
      logging: false,
    });

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const margin = 10;
    const contentWidth = 210 - margin * 2;
    const contentHeight = 297 - margin * 2;
    const imageHeight = (canvas.height * contentWidth) / canvas.width;
    const image = canvas.toDataURL('image/png');

    if (imageHeight <= contentHeight) {
      pdf.addImage(image, 'PNG', margin, margin, contentWidth, imageHeight);
    } else {
      const sliceHeight = Math.floor((contentHeight * canvas.width) / contentWidth);
      let offset = 0;
      let page = 0;
      while (offset < canvas.height) {
        const maxEnd = Math.min(offset + sliceHeight, canvas.height);
        let end = maxEnd;
        if (end < canvas.height) {
          const fits = sectionBreaks.filter(
            (position) => position > offset + sliceHeight * 0.5 && position <= maxEnd,
          );
          if (fits.length) end = fits[fits.length - 1];
        }

        const height = end - offset;
        const slice = document.createElement('canvas');
        slice.width = canvas.width;
        slice.height = height;
        const context = slice.getContext('2d');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, slice.width, slice.height);
        context.drawImage(canvas, 0, offset, canvas.width, height, 0, 0, canvas.width, height);

        if (page > 0) pdf.addPage();
        const sliceHeightMm = (height * contentWidth) / canvas.width;
        pdf.addImage(slice.toDataURL('image/png'), 'PNG', margin, margin, contentWidth, sliceHeightMm);
        offset = end;
        page += 1;
      }
    }

    pdf.save(filename);
  } finally {
    sheet.remove();
  }
}

let aboutExportBusy = false;

async function exportAboutPdf() {
  if (aboutExportBusy) return;
  aboutExportBusy = true;
  if (aboutExport) aboutExport.disabled = true;
  setAboutExportStatus('正在生成…');

  let sheet;
  try {
    sheet = buildAboutPrintSheet();
    await saveSheetAsPdf(sheet, '透视筑检-项目说明.pdf');
    setAboutExportStatus('已导出');
  } catch (error) {
    console.error('[pdf] 导出失败', error);
    setAboutExportStatus('导出失败，请再试一次。');
  } finally {
    sheet?.remove();
    aboutExportBusy = false;
    if (aboutExport) aboutExport.disabled = false;
    window.setTimeout(() => setAboutExportStatus(''), 2500);
  }
}

function buildHealthPrintSheet() {
  const sheet = document.createElement('div');
  sheet.className = 'about-print-sheet';
  sheet.setAttribute('aria-hidden', 'true');

  const heading = document.createElement('h1');
  heading.textContent = '模型体检报告';
  const subtitle = document.createElement('p');
  subtitle.className = 'about-print-sub';
  const date = new Date().toLocaleDateString('zh-CN');
  subtitle.textContent = `透视筑检 · ${date} · 结果需人工复核`;
  sheet.append(heading, subtitle);

  const source = healthLayer?.querySelector('.page-body');
  if (source) {
    const clone = source.cloneNode(true);
    clone.querySelector('.about-export')?.remove();
    // 纸上看不到“点一下”,提示行去掉
    clone.querySelectorAll('.health-action-hint').forEach((hint) => hint.remove());
    sheet.append(...clone.childNodes);
  }
  return sheet;
}

function setHealthExportStatus(text) {
  if (healthExportStatus) healthExportStatus.textContent = text || '';
}

let healthExportBusy = false;

async function exportHealthPdf() {
  if (healthExportBusy) return;
  if (collisionState === 'busy') {
    setHealthExportStatus('等碰撞检查完再导出。');
    return;
  }

  healthExportBusy = true;
  if (healthExport) healthExport.disabled = true;
  setHealthExportStatus('正在生成…');

  let sheet;
  try {
    sheet = buildHealthPrintSheet();
    await saveSheetAsPdf(sheet, '透视筑检-模型体检.pdf');
    setHealthExportStatus('已导出');
  } catch (error) {
    console.error('[pdf] 模型体检导出失败', error);
    setHealthExportStatus('导出失败，请再试一次。');
  } finally {
    sheet?.remove();
    healthExportBusy = false;
    if (healthExport) healthExport.disabled = false;
    window.setTimeout(() => setHealthExportStatus(''), 2500);
  }
}

pipeBriefing?.addEventListener('click', openBriefingPage);
briefingBack?.addEventListener('click', closeBriefingPage);
briefingRecordsButton?.addEventListener('click', openRecordsPage);
recordsBack?.addEventListener('click', closeRecordsPage);
// 空状态给一个真的去处:回到模型、清掉选中,等用户重新点一根管线
recordsGo?.addEventListener('click', deselectPipe);
aboutEntry?.addEventListener('click', () => {
  closeSettings();
  closeSideMenu(false);
  openAboutPage();
});
aboutBack?.addEventListener('click', closeAboutPage);
aboutExport?.addEventListener('click', exportAboutPdf);

function openManualPage() {
  openPageLayer(manualLayer, manualPage, manualBack);
}

function closeManualPage() {
  closePageLayer(manualLayer, menuButton);
}

manualEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openManualPage();
});
manualBack?.addEventListener('click', closeManualPage);

healthEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openHealthPage();
});
healthBack?.addEventListener('click', closeHealthPage);
healthExport?.addEventListener('click', exportHealthPdf);
healthCollisionList?.addEventListener('click', (event) => {
  const button = event.target.closest('[data-collision-key]');
  if (!button) return;
  const item = collisionItems.find((entry) => entry.key === button.dataset.collisionKey);
  if (!item) return;
  closeHealthPage();
  viewer?.focusOnCollision?.(item.a.id, item.point);
});
lowClearanceRange?.addEventListener('input', () => {
  applyLowClearance(Number(lowClearanceRange.value));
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
    // 剖切条如果已经开着,进漫游后同样会闲置收起
    startSectionPeekTimer();
  } else {
    clearSectionPeekTimers();
    sectionPeekHold = false;
    hideSectionPeek();
    if (sectionOn && sectionPanel && !sectionPanel.classList.contains('is-visible')) {
      showSectionPanel();
    }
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

function hideSettingsSubviews() {
  if (appearanceView) appearanceView.hidden = true;
  if (healthSettingsView) healthSettingsView.hidden = true;
}

function showSettingsMenu() {
  if (!settingsMenuView) return;
  settingsMenuView.hidden = false;
  hideSettingsSubviews();
  if (settingsBack) settingsBack.hidden = true;
  if (sheetTitle) sheetTitle.textContent = '设置';
  const body = sheet?.querySelector('.sheet-body');
  if (body) body.scrollTop = 0;
}

function showAppearance() {
  if (!settingsMenuView || !appearanceView) return;
  settingsMenuView.hidden = true;
  hideSettingsSubviews();
  appearanceView.hidden = false;
  if (settingsBack) settingsBack.hidden = false;
  if (sheetTitle) sheetTitle.textContent = '外观与美化';
  const body = sheet?.querySelector('.sheet-body');
  if (body) body.scrollTop = 0;
  settingsBack?.focus({ preventScroll: true });
}

function showHealthSettings() {
  if (!settingsMenuView || !healthSettingsView) return;
  settingsMenuView.hidden = true;
  hideSettingsSubviews();
  healthSettingsView.hidden = false;
  if (settingsBack) settingsBack.hidden = false;
  if (sheetTitle) sheetTitle.textContent = '检查设置';
  if (lowClearanceRange) lowClearanceRange.value = String(lowClearanceLimit);
  if (lowClearanceOutput) lowClearanceOutput.textContent = `${lowClearanceLimit.toFixed(2)} m`;
  const body = sheet?.querySelector('.sheet-body');
  if (body) body.scrollTop = 0;
  settingsBack?.focus({ preventScroll: true });
}

appearanceEntry?.addEventListener('click', showAppearance);
healthSettingsEntry?.addEventListener('click', showHealthSettings);
settingsBack?.addEventListener('click', showSettingsMenu);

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

/* ---------- 侧边控制面板 ---------- */

let sideMenuCloseTimer = 0;

function openSideMenu() {
  if (!sideMenuLayer) return;
  window.clearTimeout(sideMenuCloseTimer);
  setZoneOptionsOpen(false);
  sideMenuLayer.hidden = false;
  void sideMenuLayer.offsetWidth;
  sideMenuLayer.classList.add('is-open');
  appShell?.classList.add('is-menu-open');
  menuButton?.setAttribute('aria-expanded', 'true');
  sideMenu?.focus({ preventScroll: true });
}

function closeSideMenu(restoreFocus = true) {
  if (!sideMenuLayer || sideMenuLayer.hidden) return;
  sideMenuLayer.classList.remove('is-open');
  appShell?.classList.remove('is-menu-open');
  menuButton?.setAttribute('aria-expanded', 'false');
  window.clearTimeout(sideMenuCloseTimer);
  sideMenuCloseTimer = window.setTimeout(() => {
    if (!sideMenuLayer.classList.contains('is-open')) sideMenuLayer.hidden = true;
  }, 360);
  if (restoreFocus) menuButton?.focus({ preventScroll: true });
}

menuButton?.addEventListener('click', openSideMenu);

sideMenuCloseButtons.forEach((button) => {
  button.addEventListener('click', () => closeSideMenu());
});

settingsEntry?.addEventListener('click', () => {
  closeSideMenu(false);
  openSettings();
});

settingsLayer?.querySelectorAll('[data-close-settings]').forEach((button) => {
  button.addEventListener('click', closeSettings);
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (manualLayer && !manualLayer.hidden) {
    closeManualPage();
    return;
  }
  if (aboutLayer && !aboutLayer.hidden) {
    closeAboutPage();
    return;
  }
  if (healthLayer && !healthLayer.hidden) {
    closeHealthPage();
    return;
  }
  if (recordsLayer && !recordsLayer.hidden) {
    closeRecordsPage();
    return;
  }
  if (briefingLayer && !briefingLayer.hidden) {
    closeBriefingPage();
    return;
  }
  if (settingsLayer && !settingsLayer.hidden) {
    closeSettings();
    // 从侧边面板进来的设置关掉后,先回到面板;直接在模型上打开设置的,仍然清掉点选
    if (!(sideMenuLayer && !sideMenuLayer.hidden)) deselectPipe();
    return;
  }
  if (sideMenuLayer && !sideMenuLayer.hidden) {
    closeSideMenu();
    return;
  }
  closeSettings();
  deselectPipe();
});

/* ---------- 启动 ---------- */

initLiquidGlass();
viewer = initViewer(viewerHost);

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
  loadZones();
}

applyLowClearance(readLowClearance(), false);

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
