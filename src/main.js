import './theme.css';
import './app.css';
import { initLiquidGlass } from './liquid-glass.js';

const statusLine = document.querySelector('#stage-status');
const tabsBar = document.querySelector('.tabs');
const tabThumb = document.querySelector('.tab-thumb');
const tabs = Array.from(document.querySelectorAll('.tab'));
const settingsButton = document.querySelector('#settings-button');

const modeStatus = {
  透视: '透视 · 3D 模型将在下一步接入',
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

if (settingsButton && statusLine) {
  settingsButton.addEventListener('click', () => {
    statusLine.textContent = '设置 · 下一步接入';
  });
}

// 先启动液态玻璃,再量选中块的位置
initLiquidGlass();

requestAnimationFrame(() => {
  moveThumb(getActiveTab(), false);
  tabsBar?.classList.add('is-ready');
});

if (document.fonts?.ready) {
  document.fonts.ready.then(() => moveThumb(getActiveTab(), false));
}

// 让手机状态栏颜色跟着主题变量走,不写死第二个色值
const themeMeta = document.querySelector('meta[name="theme-color"]');
const appBackground = getComputedStyle(document.documentElement)
  .getPropertyValue('--bg-app')
  .trim();

if (themeMeta && appBackground) {
  themeMeta.setAttribute('content', appBackground);
}
