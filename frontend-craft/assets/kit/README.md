# 高精度零依赖零件库（Kit）

面向无外部依赖单文件 HTML（Claude Desktop Artifacts、Pi 纯文本模型与本地离线页面）提供可直接内联拷贝的配色变量与出版级图表函数，避免弱模型手搓坐标轴、留白和对比度时翻车。

- [themes.css](themes.css)：6 套按停留时长与表面材质整理的浅/暗色参考起点（全项对比度 ≥ 4.5:1），用于加速起手或做护眼底色校验；鼓励根据题材物性继续改写主色与强调色，不强制照抄原色号。
- [charts.js](charts.js)：3 个零依赖、自带 `ResizeObserver` 容器重绘（保证手机端 SVG 文字永不小于 12px）的出版级数据可视化函数：`renderLineChart`、`renderBulletBars`、`renderStackedBar`。

## 使用原则

1. 单文件交付时，将 `themes.css` 里选中的 1 套变量（及可选 1 套深色切换变量）直接拷入 `<style>`，将所需图表函数直接内联进 `<script>`，零外链 CDN。
2. 严禁把 `renderLineChart` 塞在缩死宽度的静态 `viewBox` 里；必须保持按容器像素宽度绘制，才能同时通过桌面与 390px 窄屏的清晰度检查。
