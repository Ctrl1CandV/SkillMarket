# frontend-craft 3.0.0 维护说明（2026-12-04）

同一天改的还有 product-design 0.7.0 和 video-craft 2.0.0，思路相同，分别见 [product-design 说明](../../product-design/reports/0.7.0-notes-2026-12-04.md) 和 [video-craft 说明](../../video-craft/reports/2.0.0-notes.md)。

## 为什么改

目标变了：不再给弱模型托底，只管让强模型用了技能之后做得更好，底线是和不带技能持平。

回头看已有的运行日志（`gpt-6.2-sol` 和 `minimax-m4` 的几组），带技能和不带技能的做法几乎一样：

- 带技能：读 `SKILL.md` 和大约 20 个参考文件（约 6.5 万字），然后一次写完整个页面（2.8 万到 3.1 万字符），跑检查脚本，看 4 到 9 张截图，做两三处小修。
- 不带技能：13 到 19 步，同样一次写完（2.8 万到 3.0 万字符），看 2 张截图，小修。

页面在那一次写入时就定型了，定在模型的第一联想上。技能里的设计步骤成了事后补的说明，看图环节只修缺陷。技能正文和参考几乎都在讲“不要出错、不要过头”，没有哪一处逼模型在写之前拿定一个主意。2.4.0 的抽牌之所以有效，是因为它在写之前把一个具体的、有约束力的形式摆到模型面前；但牌的内容和题材无关，赢是碰运气，输是牌和用途冲突。

外部材料里和这个判断对得上的：

- Anthropic《Improving frontend design through Skills》：模型的输出会收敛到同一种样子；短而具体、按维度（字体、颜色、动效、背景）给的指引比长文有效；说明越长效果越差。
- 两篇看图迭代的论文（arXiv 2604.05839、2510.11498）：批评后再改比直接改好；三轮迭代的收益递减（合计 5% 到 9%）；从几个候选里选最好的一个收益更大（11% 到 18%）；修改后不如原来就不采纳。

## 改了什么

流程从“读很多、一次写完、修缺陷”改成五步，每一步落在一个文件或一条命令上：

1. **定主意，写进 `concept.md`。** 用途、核心对象、主意（换了题材就不成立的一句话）、记忆点（在首屏的位置和大小）、不做什么。
2. **抽两张牌，各做一版首屏，看图选。** `draw-direction.mjs concept.md` 先检查 `concept.md` 写全了没有（没写全不抽），按用途去掉不合适的牌，随机抽两张，各带一个主色起点，把抽牌结果记回 `concept.md`。`compare.mjs` 给两版首屏截图、并排成一张图，量出字号尺度、字体数和色相数，把主意和记忆点原样印在一组对比问题上面。
3. **把选中的方向做足。** 字、色、动、图四样往哪里使劲，合并成一份 [craft.md](../../../frontend-craft/references/craft.md)。
4. **看图，先写批评，再升级一轮。** `pagecheck.mjs --concept concept.md` 在量完可测的问题之后，把桌面宽度下的页面按屏存成截图（最多 8 屏，滚动到位再截），再打印六个要看着图回答的问题，其中带上量到的“最大字是正文的几倍”“首屏几种色相”。
5. **交付。** 可量的问题交给脚本，正文里不再列保底清单。

`SKILL.md` 从约 5900 字减到约 2700 字；一次典型任务要读的内容从约 6.5 万字减到约 1 万字（正文、`craft.md`、`benchmarks.md` 和单招索引；牌面由脚本打印，不必读）。

### 脚本

- `scripts/concept.mjs`（新）：读 `concept.md`，三个脚本共用。
- `scripts/draw-direction.mjs`：参数从 `--for <用途>` 改成 `<concept.md>`，一次抽两张；已抽过的牌不再出现。
- `scripts/compare.mjs`（新）。
- `scripts/pagecheck.mjs`：加 `--concept`、按屏截图和看图问题；去掉“深色底上的彩色光晕”这一项（它是口味上的限制，不是可量的错误）。回归测试 `maintenance/frontend-craft/evals/test_pagecheck.mjs` 同步，57 项通过。

### 删掉的

都能从提交 `82f2667` 找回。

- 参考：`layout.md`、`content.md`、`local-interfaces.md`、`color-directions.md`、`style-samples.md`、`reference-selection.md`、`dark-mode-craft.md`、`exemplar-index.json`。
- 并进 `craft.md` 后删掉原文件：`visual-style.md`、`cjk-typography.md`、`scenarios.md`、`review.md`、`icons-diagrams.md`、`media-assets.md`。
- `exemplars.md` 只留下十二个站点的实测参数表，改名 `benchmarks.md`。
- 资源：`assets/kit/`、`assets/recipes/`、`assets/starters/`、`assets/style-lab/`、`assets/color-studio/`、`assets/references/`。
- 七个成品样例移到 [archive/examples-2.5.0](../archive/examples-2.5.0/)。我看了它们的首屏截图：做得规整，但七个里有六个是圆角卡片的后台样式，正是抽牌要排除的那种外观，留在技能里会把模型往回拉。

### 留下的

`references/form-directions.md`（16 张牌，脚本的数据）、`references/craft.md`、`references/benchmarks.md`、`references/3d-web-craft.md`、`assets/moves/`（六个单招）、`scripts/flow-template.mjs`。

## 2.5.0 的去向

2.5.0（抽牌前用 `--for` 报用途）没有单独提交，也没有跑完验证：为它启动的 `gpt-6.2` 对照批次在评审叫停后中止，没有结果。按用途过滤牌的做法并进了 3.0.0，用途改从 `concept.md` 里读。

## 没有验证的

这一版只做了脚本层面的自查：三个脚本跑通，拒绝逻辑正确，回归测试通过，技能内链接无断链。**没有让模型按新流程做过任何页面**，下面这些都还只是推断：

- 模型会不会真的先写 `concept.md` 再动手（脚本只能保证不写就抽不了牌）。
- 两版首屏会不会都做到够看的完成度，还是其中一版被敷衍。
- 看图选的时候会不会仍然偏向接近自己默认的那一版。
- 批评那一轮会不会真的重做最弱的一处。
- 多出来的时间和字数有多少。

等评审允许后，用 `openai-codex/gpt-6.2-sol` 和 `openai-codex/gpt-6.2-astra` 做小规模对照。
