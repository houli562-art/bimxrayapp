# 主页面 UI 样稿 · 液态玻璃(深色 / 银白)

这是 2026-12-08 按用户要求做的独立样稿,用来比较两种主页面方向,**不影响正式页面**。

## 怎么打开

```bash
npm run dev
```

手机和电脑在同一网络,打开:

- 样稿:`http://<电脑的局域网 IP>:5173/docs/ui-proto/`
- 正式页面:`http://<电脑的局域网 IP>:5173/`

电脑上直接打开 `http://localhost:5173/docs/ui-proto/` 也可以,会显示成 390px 宽的手机框。

## 能看什么

- 顶栏、3D 模型区、底部四个页签、剖切条、右下角状态文字。
- 右上角设置里有两组对比:
  - **样稿对比**:深色 / 银白;
  - **玻璃质感**:液态(边缘折射)/ 磨砂(CSS 背景模糊)。
- X 光和剖切是真的能用的,3D 场景就是正式工程里的教学样板。
- 漫游 / 扫码 / 拍照只切换底部选中项,会提示"沿用正式页面"。

## 实现说明

- 3D 直接 import 正式工程的 `src/viewer.js`,没有复制第二套模型。
- 玻璃边缘折射用 Hyalite 0.5.0(MIT),放在 `vendor/`;浏览器不支持时 `Hyalite.supported()` 返回 false,自动退回 CSS 磨砂。
- 玻璃面板只在可见时挂折射;页面切到后台会卸掉。
- 颜色仍然全部来自 `src/theme.css` 的 CSS 变量,深色复用现有「墨灰」主题。
- 字体子集已把本目录的用字算进去(`scripts/build-font.mjs`),新字不会掉回系统字体。

## 许可证

- `vendor/hyalite.js`:`MIT © 2026 VII-Cae (VII)`,全文见 `vendor/Hyalite-LICENSE.txt`,已记录到 `docs/依赖清单.md`。
- 参考项目 [`Vuslat-Y/liquid-glass-room`](https://github.com/Vuslat-Y/liquid-glass-room) 的原创代码和教程是 NOASSERTION / 仅供非商业使用,**没有拷贝**;只借鉴了做法、参数和取舍,界面由我们自己写。
- 这个目录不进入 `npm run build`,不是正式依赖;用户看完样稿后再决定要不要合并进主页面。

## 已知限制

- 这是 UI 样稿,不是正式功能页;不要拿它当验收版本。
- 3D 场景是教学样板,不是真实项目。
- 折射在 Chromium 内核浏览器上效果最好;iOS Safari / 部分 WebView 会自动用磨砂。
- 老手机同时跑 3D 和折射可能掉帧,设置里切「磨砂」可减轻负担。
