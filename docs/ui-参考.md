# GitHub 界面/动效参考(2026-12-02)

规则:只借鉴布局、层级、动效思路;**不拷贝任何代码**。要拷代码必须先确认 MIT、Apache-2.0、ISC、BSD 这类宽松许可证并保留声明;GPL、AGPL、没有许可证的一行都不拷。

## 液态玻璃

| 项目 | 星标 | 许可证 | 借鉴了什么 | 没拷什么 |
|---|---|---|---|---|
| [iyinchao/liquid-glass-studio](https://github.com/iyinchao/liquid-glass-studio) | 873 | MIT | 用 WebGL2 做圆角玻璃:圆角 SDF、边缘折射、高光分层 | React/WebGPU 整套代码;不引入框架 |
| [archisvaze/liquid-glass](https://github.com/archisvaze/liquid-glass) | 853 | MIT | 多层高光和“玻璃后面有东西”的层次感 | demo 的 SVG 滤镜代码 |
| [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass) | 491 | MIT | 控件用弹簧物理,玻璃按压有回弹 | React 组件代码 |
| [naughtyduk/liquidGL](https://github.com/naughtyduk/liquidGL) | 1126 | **NOASSERTION(没有明确许可证)** | 只看效果和交互 | **一行不拷** |
| [ybouane/liquidglass](https://github.com/ybouane/liquidglass) | 685 | **无许可证** | 只看效果 | **一行不拷** |

## iOS 式切换动效

| 项目 | 星标 | 许可证 | 借鉴了什么 | 没拷什么 |
|---|---|---|---|---|
| [Yalantis/Segmentio](https://github.com/Yalantis/Segmentio) | 2511 | MIT | iOS 分段控件的滑块、弹簧回弹、按压反馈 | 原生 Swift 代码;网页里自己实现 |
| [gmarm/BetterSegmentedControl](https://github.com/gmarm/BetterSegmentedControl) | 2413 | MIT | 选中块滑动而不是淡入淡出 | 原生 Swift 代码 |
| [polqf/TwicketSegmentedControl](https://github.com/polqf/TwicketSegmentedControl) | 1737 | MIT | 滑块跟随手指、松手吸附 | 原生 Swift 代码 |

## 本项目实际怎么做

- 液态玻璃:自己写一套片元着色器(圆角距离场 + 边缘折射 + 慢速内部波动 + 左上高光 + 轻微色散),同一套逻辑编译成 WebGL2 和 WebGL1 两个版本;每个玻璃面板一张小画布,共用 30fps 循环。
- 降级顺序借鉴 liquidGL 的思路:**WebGL2 → WebGL1 → CSS 毛玻璃**。WebGL1 覆盖绝大多数 2015 年以后的老手机;两者都没有时,画布不插入,直接用 CSS 的渐变、内高光和 `backdrop-filter`,功能和样子都不至于塌掉。
- 切换动效:底部一条圆角玻璃浮条里放一个绝对定位的“选中块”,用 CSS 变量控制位置和宽度,460ms 弹簧曲线滑动;按下时轻微压扁,文字同步缩放,模拟 iOS 分段控件。
- 顶栏和底栏改成“浮在内容上的圆角玻璃条”,不再贴边,让上下和 3D 场景之间留出呼吸感(按用户给的参考图和反馈)。
- 没有拷任何第三方代码;以上项目只用于确认“这样做可行、大概长什么样”。
