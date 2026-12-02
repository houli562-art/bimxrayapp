import './theme.css';
import './app.css';

const statusLine = document.querySelector('#stage-status');
const tabs = Array.from(document.querySelectorAll('.tab'));
const settingsButton = document.querySelector('#settings-button');

const modeStatus = {
  透视: '透视 · 3D 模型将在下一步接入',
  漫游: '漫游 · 下一步接入',
  扫码: '扫码 · 下一步接入',
  拍照: '拍照 · 下一步接入',
};

function setActiveTab(activeTab) {
  tabs.forEach((tab) => {
    const isActive = tab === activeTab;
    tab.classList.toggle('is-active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });

  if (statusLine) {
    statusLine.textContent = modeStatus[activeTab.dataset.mode] ?? '';
  }
}

tabs.forEach((tab) => {
  tab.addEventListener('click', () => setActiveTab(tab));
});

if (settingsButton && statusLine) {
  settingsButton.addEventListener('click', () => {
    statusLine.textContent = '设置 · 下一步接入';
  });
}

// 让手机状态栏颜色跟着主题变量走,不写死第二个色值
const themeMeta = document.querySelector('meta[name="theme-color"]');
const appBackground = getComputedStyle(document.documentElement)
  .getPropertyValue('--bg-app')
  .trim();

if (themeMeta && appBackground) {
  themeMeta.setAttribute('content', appBackground);
}
