# Duplex Apartment 公开样板(教学用)

## 来源与许可

- 名称:Duplex Apartment Test Files,建筑 + 机电两个 IFC
- 提供方:buildingSMART International(BSI)
- 必须保留的署名:`BSI (2020) "Duplex Apartment Test Files," buildingSMART International`
- 来源:https://github.com/buildingsmart-community/Community-Sample-Test-Files/tree/main/IFC%202.3.0.1%20(IFC%202x3)/Duplex%20Apartment
- 许可证:CC BY 4.0
- 获取日期:2026-12-09
- 性质:**公开样板,不是真实项目。** 页面、截图、PDF 都要标“公开样板 / 教学用”,不能写成真实项目。

## 改了什么

- 用 `ifc-lite` 的 geometry / WASM 把 `Duplex_A_20110907.ifc`(建筑)和 `Duplex_MEP_20110907.ifc`(机电)转成 `duplex.glb`。
- 坐标是米、Y 轴向上,保留原 IFC 坐标;没有旋转、缩放或重建几何。
- 去掉 `IfcSpace`、`IfcOpeningElement` 等不显示的几何。
- 把 IFC 属性表整理成 `duplex.properties.json`,按 GlobalId 对应 GLB 节点。
- 系统分类(给水 / 排水 / 暖通 / 电气 / 其他)按属性里的 `System Type` 推导;没有属性就归“其他”,没有猜。
- 没有生成或补造管径、标高、材质。

## 已知问题(重要)

这个样板本身有“属性值和几何对不上”的问题:

- 427 根 `IfcFlowSegment` 的 `Outer Diameter` / `Diameter` 属性(例如 110 mm)和几何量出的外径(约 33 mm)不一致;
- `Size` 写的是 25 mm,和几何的 33 mm 更接近,但两者也不完全相等;
- 312 个 `IfcFlowFitting` 也有类似冲突。全部 1141 个构件里,747 个带冲突提示。

转换没有“修”这个矛盾。`duplex.properties.json` 里同时保留:

- `diameter`:资料里写的值;
- `geometryMinExtent`:按导出几何包围盒量出的最小边(圆管可当外径粗算);
- `conflicts`:一句人话提示,说明两个来源不一致、需要人工核对。

2.5 的界面必须同时显示“资料值”和“几何量测值”,并写“需人工核对”;不能只挑一个看起来顺眼的数,也不能拿它当真实工程数据。原因(是类型属性、公称直径还是别的)没有确认,不要编解释。

## 文件

| 文件 | 大小 | 说明 |
|---|---:|---|
| `duplex.glb` | 17 MB | 建筑 + 机电几何;gzip 后约 4.3 MB |
| `duplex.properties.json` | 3.2 MB | 属性表;gzip 后约 0.17 MB |

源 IFC 在本地 `models/duplex/`,不随页面发布;需要时按上面的来源链接重新下载。

## 怎么再次生成

转换脚本在 `D:\Projects\tools\ifc-mesh-work`(临时目录,不在本项目仓库)。用的是 `@ifc-lite/geometry` + `@ifc-lite/wasm`(MPL-2.0)和自写的 GLB writer;没有把 `ifc-lite` 放进网页运行包。许可证记录见 `docs/依赖清单.md`。
