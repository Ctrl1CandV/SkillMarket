# 零依赖组件

这些配色变量和图表函数可以内联到单文件离线 HTML。能开浏览器时用页面检查工具；不能开浏览器或不能看图时，说明做过哪些源码检查。

- [themes.css](themes.css) 提供可以比较的表面明度和文字角色。按当前对象、素材和使用场景重新决定色相，并核对实际前景与背景的对比度。
- [charts.js](charts.js) 提供 `renderLineChart`、`renderBulletBars` 和 `renderStackedBar`，用 `ResizeObserver` 按容器宽度重绘，避免窄屏缩字。

## 使用原则

1. 单文件交付时把需要的变量和图表函数内联到 `<style>` 和 `<script>`，不用外链 CDN。
2. 图表按容器像素宽度绘制。不要将 `renderLineChart` 放进固定尺寸后整体缩放的 `viewBox`，否则窄屏上的文字可能小于 `12px`。
3. 在技能目录运行 `node scripts/pagecheck.mjs <页面> --out <输出目录>`。如浏览器依赖已放在另一目录，用 `FC_NODE_MODULES` 指定包含 `node_modules` 的目录；用 `FC_CHROME` 指定可运行的 Chrome。能看图时打开截图，按[看图与修订](../../references/review.md)核对。
