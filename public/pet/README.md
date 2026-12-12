# 桌宠形象放这里

现在用的是用户提供的 Clawd 像素图包：`idle`、`happy`、`sleeping`、`thinking`、`walk`、`working` 六个状态各有一张 GIF，同名 PNG 给“减少动态效果”用。来源和授权记录在 `来源.md`。

`pet.svg` 是原创像素螃蟹，图包加载失败时兜底。

## 状态对应

- `idle.gif`：默认、待机。
- `happy.gif`：答对、体检完。
- `sleeping.gif`：45 秒没互动。
- `thinking.gif`：解释管线、体检提示。
- `walk.gif`：漫游、拖动。
- `working.gif`：新手引导。

## 换图

- 只想换一张静态图：放 `pet/pet.png` 或 `pet/pet.webp`，会优先于六状态图包。
- 想换六状态：替换同名 GIF 和 PNG，保持 360×360、透明底。
- 图必须是你自己的，或有明确授权；来源记到 `来源.md`。不要直接拿网上或别的项目的图。
- 换图后线上还是旧图，是缓存：把 `public/sw.js` 第一行的 `CACHE` 日期改一下，或把 `index.html` 里 `?v=` 后面的数字改一下，再重新构建部署。

单张图建议正方形、透明背景、边长 192 到 384 像素。
