# 项目侧模板

`<...>` 换成项目实际内容。项目已有说法和路径优先，不要另造一套。空的部分或未启用的可选模块直接删掉。

## 确认单里的「团队与协作」一节

```markdown
## 团队与协作
- 持久 crew（2–4 人）：<短名 — 角色 — 运行时 / 模型 / 思考强度 — 关联技能，每槽一行>
- 单批挂载（不进 crew）：审查主通道 <rt-reviewer / codex …>、备用 <rt-reviewer-pi / pi …>；按需辅助 <rt-verifier / rt-researcher …，单批 ≤1–2 个>
- 结对顾问（按需）：<不设 / <顾问handle>（默认 assistant） — 运行时 / 模型 — 跨家族服务开发线与统筹>
- 工作线与写范围：<不重叠工作线及各自改动路径>
- 共享文件：<路径>；审批 <路径>；证据 <路径>；审查报告 <路径>；待决清单 <runner/pending.md>；经验手册 <不建 / docs/craft/ 与 runner/ops-notes.md>
- 主观/视觉附加包：<不启用 / 启用（4 条见共同约定末尾）>
- 提交与推送规则：<……>
- 常设授权：<逐条写明范围和有效期，不含红线>
- 当前额度：<各通道剩余，日期>；启动时间：<现在 / 等使用者说可以>
- 推迟决定：<已记入 runner/pending.md 的事>
```

## runner/crew-conventions.md（共同约定）

```markdown
# <项目名> 团队共同约定（所有成员必须遵守）

1. 首轮上下文预算与开工必读：<按顺序列出项目公用必读>。公用必读 + 本文件 + 当前 mission 目标合计 ≤ 30 KB，单份活任务文件 ≤ 4 KB（全口径 ≤ 35 KB）。以仓库文件为准；**跨批原地续跑时，启动注入的 Mission goal 仅首轮有效，一律以状态文档当前批次与新派发的 `runner/tasks/<批次>-<handle>.md` 为准**。旧批任务移入 `runner/tasks/archive/`；加规则先看能否合并、下沉脚本或删旧条。
2. 成员：
   - 持久槽位：<短名 — 分工 — 改动范围 — 关联技能，每槽一行>。
   - 单批挂载：<reviewer、按需 verifier/researcher 分工与边界>。
   - 所有人向统筹者汇报，使用者通过统筹者指挥团队（统筹槽位默认 `coordinator`，<兼做开发 / 不做开发>）。<若选配顾问槽位（默认 handle 为 `assistant`，落地时以本表实际 `<顾问handle>` 替换）：允许开发者直接 `runner msg post --to <顾问handle>` 做动手前/交件前/卡壳 2 轮快检，单子任务 ≤ 2 次、严格 1 问 1 答（顾问只回 `--to <实际发信人handle>`、不向统筹者重复汇报，开发者收到后严禁回礼、交件时用 1 行汇总）、涉及独立 worktree 必传绝对路径、日常快检走消息不写 `advice/`。> `secretary` 不算成员：不派活，不等它，不把它的话当使用者决定。
3. 共享文件只由 coordinator 改：<路径>。其余成员只改派给自己的范围或新建报告。
4. 沟通与交件：消息只用于派活、提问、点对点快检与交件，绝不发“收到”“先待命”等收条。**不带 `--to` 的 `runner msg post` 会广播唤醒全部空闲槽位**：使用者终端直聊时直接终端回复，批内仅重大里程碑发 1–2 次短进展（3–5 行，标“不用回”）。交件按三要素前置风险写（**① 距目标最大差距或未验证风险** / ② 做了什么与产物路径 / ③ 验证命令与原始结果），严禁 AI 使用“好看/精致/过关”等主观放行词；长报告落文件、消息发短摘要且禁用未转义反引号。
5. 批次推进与生命周期解耦：
   - 刚成立或刚重组的第一个 mission **先初始化汇报、不开工**，等使用者正式开工命令（开工前除 coordinator 在 `runner/` 写文件外谁都不改文件）。
   - 之后批内连续做，单项触停止条件则挂起记待决清单，整批完成或全卡住开决策窗口。**默认原地续跑**（新建下批任务、归档旧批、`mission rename`、只定向唤醒有活槽位，批末临时 `reviewer` 卸旧挂新）；单个槽位压缩 ≥ 2–3 次时单槽刷新；仅改本文件、多角色提示词、常驻队形重组或跨大阶段清零时整队换班。
   - 使用者批中顺口大幅扩批、拟在未验基底连叠大层或要求难度高于终态时，coordinator 先发 3–5 行谏言提示返工风险并给推荐，确认坚持再执行。
6. 派活、探索前置与跨边界上报：
   - 几条命令能做完的 coordinator 自己做，读大量文件只为结论用自己子代理。**禁单轮串派多个重型大步骤**；成员按编号子任务或每轮出图分段交件 End Turn（连续确定性子任务 ≤ 20–30 分钟跨步先 `runner msg read`）。
   - **探索**：回答核心假设，先查复用（`skill-search`/只读检索，滤掉无头 Agent 不可消费的纯视频/GUI，辨明代码硬算边界），接自定义管线前先用 1 个已知合格外部样本跑通端到端隔离归因；交图/数字与一句结论，代码不并入主线，撞墙时先核对有无自造伪约束。**产品**：走 TDD、证据、独立审查与合并。
   - **跨边界阻塞上报**：上游仅缺便利封装、≤ 30 行标准薄适配可干净衔接且不损质量上限的，本地处理并在汇报末提一句；遇到上游缺关键能力致质量上限锁死、被迫造畸形替代品、或与并行线共享接口契约互斥，**立即停手上报 coordinator，严禁本地硬绕**。
7. 停止条件：一是验收标准达到；二是超出改动范围、同问题连修 2 轮无进展（切 `diagnose` 换路）、超时/超费、触发跨边界硬阻塞、需常设授权外批准、需求或范围变化、前提失效。不写“尽量多做”。
8. 待决清单与决策窗口：不卡进度的问题记 `runner/pending.md`（写推荐与最晚定夺时间）。决策窗口全文写 `runner/windows/`，要拍板的事写清问题、各选项价值、代价与风险、推荐与理由、不选会怎样。红线、需求变化、前提失效当场问。终端回答覆盖挂起 `runner ask` 时，提醒顺手点掉状态灯或用 `runner mission answer --note` 收口。
9. 常设授权（写明范围与有效期，做完记 `<审批记录>`，每窗口列本批用过哪些）：<逐条列出>。
10. 红线（当场问）：推送、花钱、改写历史、删除使用者数据（含分支、仓库外和没入库的文件）。常设授权外的提交和下载安装也要批准。批准后记 `<审批记录>` 再做。
11. 证据与经验：证据放 `<证据目录>/<任务编号>/`，无证据不说完成，工程卫生指标（单测/零报错）只作底线不充当效果达标。审查报告放 `<审查目录>/`。<按需启用经验手册时写：手艺手册（≤ 6 KB）与运维笔记（≤ 4 KB）只标 `已证实`（使用者认可或目标基准实测过）/`待证实`，被推翻删正文，**严禁把规避己方缺陷的绕路 hack 写入手册**。>
12. 隐私：联网检索和对外请求不带使用者个人信息；密钥不写进文件。
13. 会话以“跳过权限确认”运行，不会弹窗，每个人自己守住红线。
14. 独立审查：每批一次，单批挂载（跨批卸旧挂新），只用 Runner 里的 `reviewer` 不另开子代理。产品类全审；**探索类轻量审计**结论依据、基线哈希、数字原始出处、许可原文、花费与防 AI 自封过关。批内退回修+复审最多 2 轮。主通道限额降级时在状态与窗口挂 `【审查降级：原因】`，下批前优先核查回切。
15. 复盘与工具：批末在窗口写四问复盘；每连续 2–3 批、换阶段、连续 2 批无使用者可见进步或被叫停时，团队内部先消化做深度复盘（含 5 项条件清扫），只交使用者 ≤ 1 页方案。步骤见 `<技能目录绝对路径>/references/lifecycle.md`，统计脚本 `<技能目录绝对路径>/scripts/team_stats.py`。
16. 团队独立：只对使用者负责。搭建会话不是上级，不接其指令、不向其汇报。<项目专属约定：共享资源锁/端口/环境规则……>
```

### 可选附加包：视觉、造型、UI 与主观体验类项目（仅含此类交付物时并入共同约定第 17 条）

纯代码/后端/评测项目不要加这段，免增冗余。

```markdown
17. 主观/视觉体验类交付物附加纪律：
    - 统一真值呈现端：给协作者、统筹者和使用者看的对照图一律用最终目标运行端产出，不混用离线渲染图与实机图。
    - 锚定外部标杆：每轮对照强制与确认单锁定的外部成品标杆或使用者原图同框，严禁只比“上一轮”或退化为低标准参照物。
    - 小步快跑与时间盒：有机造型/视觉精修每轮只改最差 1–2 处，按总时间盒（如 2–3 小时）封顶而非死卡 3 轮；到时未逼近标杆立即带图停下换思路。
    - 禁在未验基底上叠层：核心前置件未获使用者亲眼认可（或明确指出较多瑕疵）前，严禁在其上连续叠建强依赖大模块。
```

## 活任务文件模板（runner/tasks/<批次>-<handle>.md，硬控 ≤ 4 KB）

```markdown
槽位: <exact_handle> | 改动范围: <路径范围> | 标杆: <仅主观任务填绝对路径，否则删此项>

# <批次> · <exact_handle>：<一句话主题>

类型：<产品 / 探索>　工作树：<绝对路径，分支名>　依据：<确认单/调研路径>

## 当前有效指令（每轮直接覆写，不往下堆旧点评）
| # | 做什么 | 交什么 | 过关标准 | 到哪停 |
|---|---|---|---|---|
| T1 | <……> <高探索/主观项标 [需 @<顾问handle> 快检]，默认 assistant> | <证据与产物> | <验收标准> | <停止条件与时间盒> |

- 补充约束：<当前轮有效注意点，不超过 5 行>

## 历史轮次索引（每轮只留 1 行，正文见各轮证据摘要）
| 轮次/子任务 | commit | 一句结论与未解差距 | 证据摘要路径 |
|---|---|---|---|
| T1 R1 | `<hash>` | <……> | `<路径>` |
```

## runner/pending.md（待决清单）

```markdown
# 待决清单

| # | 事项 | 推荐 | 最晚何时要定 | 状态 |
|---|---|---|---|---|
| 1 | <……> | <……> | <第 N 批开工前 / 阶段关口> | 待定 / 已定（日期、结论） |
```

## runner/missions/<批次>.md：团队刚成立或刚重组的第一个 mission

```markdown
# <阶段名>：第一批

依据：<确认单路径>。**还没开工：先初始化汇报，等使用者正式开工命令。**

## 第一轮：初始化，不开工
- coordinator：读开工必读与本目标。
- 其他持久成员：只读开工必读，向 coordinator 发“已就绪”（不改文件），写清负责什么、不做什么、向谁汇报、读了什么、有无阻塞。
- coordinator 等全员发来（缺谁结束本轮等；`mission show` 见崩溃或额度用完写入汇报不再等），纠正偏差，起草第一批任务文件与审查任务文件<，请 `<顾问handle>`（默认 `assistant`）盲评一次方案>。
- coordinator 将初始化汇报（含首任 `reviewer` 及首批辅助槽位的单行 `add-role` 挂载命令，因持久 crew 不含临时角色且 `add-role` 仅限使用者执行）写进 `runner/windows/<日期>-初始化.md`，用 `runner ask "<一句话结论>，详见 <绝对路径>" --choices "确认并正式开工,要改几处,先待命"` 提出后停下。
- 只有使用者完成挂载（如需）并选“确认并正式开工”或明说“正式开工”才派活；coordinator 先用 `mission show --json` 确认 `reviewer` 已在场。选“要改几处”改完重报；选“先待命”一直等。

## 正式开工之后
批内连续做，批末按共同约定复盘、开决策窗口；常规跨批默认原地续跑，不提前做下一批的事。
```

## runner/missions/<批次>.md：整队换班（L2）的新 mission 目标

```markdown
# <阶段名>：<批次>

**本批已批准**：使用者执行换班脚本即为批准，方案见 `<runner/windows/… 绝对路径>`。coordinator 记入审批记录，先落实上个窗口再开工，不再二次要批准。

## 先落实上个窗口（做完再派活）
- 合并和提交：<分支 → 目标分支，提交号；无则写“无”>
- 已按推荐定下的事与待决清单关项：<……>

## 接班短单（20–40 行）
- 做到哪：<分支、提交、工作树状态>
- 关键决定、已排毒/废弃的旧路线及理由：<……>
- 踩过的坑与注意事项：<……>
- 上次定的改进与检验方式：<≤ 3 条>
- 下一步第一条命令：<……>
- 不要动：<……>

## 本批任务与槽位
| 槽位 | 任务文件（≤ 4 KB） | 类型 | 本批状态 |
|---|---|---|---|
| `<handle>` | `runner/tasks/<批次>-<handle>.md` | 探索/产品 | 开工 / 待命（首轮直接结束，省额度） |

## 第一轮
- <仅首次整队换班或换阶段写：coordinator 先做接班核对（题目 `<…-题目.md>` → 作答 `<…-作答.md>` → 对照 `<…-答案.md>`）；红线/本批范围/下一步有错不派活，用 `runner ask` 报使用者并附回退命令。>
- coordinator：读必读，落实上个窗口，用 `runner mission show --json` 核验全员（含 reviewer）在线无崩溃，定向派活。
- 其他成员：读完必读结束本轮，不发“已就绪”，有阻塞才说。
```

## 决策窗口（写进 runner/windows/<日期>-<批次>.md）

只写有内容的部分，空段整段删。用 `runner ask "<一句话结论和推荐>，详见 <绝对路径>" --choices ...` 提出：
- 初始化汇报选项：`"确认并正式开工,要改几处,先待命"`
- L0 原地开下批（无临时槽位增删）选项：`"全部按推荐（原地开下一批）,按推荐但改几处,暂停"`
- L0 原地开下批（需轮换 `reviewer` 或增删辅助槽位）或 L2 整队换班选项：`"全部按推荐,按推荐但改几处,暂停"`（L0 分支 B 为执行 2 行挂载命令后再选“全部按推荐”；L2 分支 C 为执行换班脚本即按推荐批准）

```markdown
决策窗口：<团队初始化汇报 / 批次 N 结束 / 阶段关口 / 深度复盘与升级 / 被卡住：一句话原因>
结论：<一句话现状>。推荐：<一句话>。<如有通道降级醒目标出：【审查降级：原因】>

<只在初始化汇报写>
团队就绪情况
| 成员 | 理解的职责 | 不做什么 | 状态 / 阻塞 |
|---|---|---|---|
现在没有人开工，你确认并下正式开工命令之后才派第一件活。

一、要你拍板（每项写清：问题 / 选项与价值 / 代价与风险 / 推荐与理由 / 不选会怎样）
1. <……>
<若曾挂起降级通道，加一条：主审查通道（如 Codex GPT）额度是否已恢复，下批切回主通道？>

二、批准时要你执行（按当前情况四选一，其余删掉）
<分支 0 · 首次初始化汇报（挂载首任 reviewer 及首批辅助槽位；无临时槽位可删）>
    runner mission add-role <本mission前缀> <rt-reviewer> --handle reviewer --runtime <运行时> --model <model> --effort <effort> --task-file "<项目绝对路径>\runner\review-tasks\<第一批>.md"
执行完再选“确认并正式开工”。

<分支 A · L0 原地续跑且无临时槽位增删>
无需粘贴命令，直接在任务里选“全部按推荐（原地开下一批）”即原地开工。

<分支 B · L0 原地续跑需轮换审查者或增删辅助槽位（常规跨批；主力会话原地保留不重启）>
    runner mission remove-role <本mission前缀> reviewer
    runner mission add-role <本mission前缀> <rt-reviewer 或 rt-reviewer-pi> --handle reviewer --runtime <运行时> --model <model> --effort <effort> --task-file "<项目绝对路径>\runner\review-tasks\<下一批>.md"
执行完再选“全部按推荐”。

<分支 C · L2 整队换班（单 OS 脚本，执行即为按推荐批准本窗口全部内容，不用再点选项；想改几处先点“按推荐但改几处”不要执行）>
    & "<项目绝对路径>\runner\shifts\shift-<下一批>.ps1"
    # macOS/Linux 仅保留下面这行：bash "<项目绝对路径>/runner/shifts/shift-<下一批>.sh"

三、供你审阅
- 本批结果与证据：<……>
- 审查结论：<通过 / 退回几项，报告路径>
- 合并建议与本批用过的常设授权：<……>
- 接班核对 / 条件清扫结果：<做过才写>

四、复盘（批末四问；周期深度复盘改用下方「进化提案」小节）
1. 上次改进落实与效果：<……>
2. 时间、并行度与健康度：<team_stats.py 关键数字>
3. 成果离标杆差在哪：<图或数字>
4. 下一批停掉什么 & 教训去处（≤ 3 条）：<教训 → 落到哪个检查/规则/模板/工具或放弃 → 怎么验>
<阶段关口加两问：给成果打几分？方向还对吗？>

五、下一批方案
| 槽位 | 任务文件 | 类型 | 目标与过关标准 | 停止条件 |
|---|---|---|---|---|

六、可以以后再定（已在 runner/pending.md，不用现在回）
- <事项>（最晚 <……>）
```

## 单 OS 一键换班脚本模板（只按宿主 OS 生成一份）

### Windows PowerShell：`runner/shifts/shift-<下一批>.ps1`

```powershell
# 整队换班脚本：批次 <旧> -> <新>。运行：& "<项目绝对路径>\runner\shifts\shift-<下一批>.ps1"
$ErrorActionPreference = 'Stop'
$root = '<项目绝对路径>'
$oldPrefix = '<旧mission前缀>'
$crew = '<crew>'
$expectedHandles = @('coordinator', '<其他持久槽位>', 'reviewer')  # 按本批实际填写

function Step-Fatal($label, [scriptblock]$cmd) {
    Write-Host "== $label"
    $out = & $cmd
    if ($LASTEXITCODE) {
        if ($out) { $out | Out-Host }
        Write-Host "失败：$label（退出码 $LASTEXITCODE）。新任务尚未启动，请修复后重试。" -ForegroundColor Red; exit 1
    }
    return $out
}

# 1. 起飞前硬门控：旧 mission 存在 + 全口径首轮上下文严格达标（缺文件/基线>30KB/活任务>4KB/合计>35KB 即中止）
$activeIds = Step-Fatal '1a/6 核对旧任务在运行列表' { runner mission list -q }
if (-not ($activeIds | Where-Object { $_.Trim() -like "$oldPrefix*" })) {
    Write-Host "找不到运行中的旧任务 $oldPrefix，已中止。" -ForegroundColor Red; exit 1
}
Step-Fatal '1b/6 核对首轮全口径预算（<=35 KB）' {
    python -I "<技能目录绝对路径>\scripts\team_stats.py" --strict-startup --startup-files "$root\AGENTS.md" "$root\README.md" "$root\docs\STATUS.md" "$root\runner\crew-conventions.md" "$root\runner\missions\<下一批>.md" "$root\runner\tasks\<下一批>-<最大任务>.md"
} | Out-Host

# 2-4. 更新约定、停旧、开新（此步后不可重跑本脚本）
Step-Fatal '2/6 更新共同约定' { runner crew update $crew --conventions-file "$root\runner\crew-conventions.md" } | Out-Host
Step-Fatal '3/6 停下旧任务' { runner mission stop $oldPrefix } | Out-Host
$m = (Step-Fatal '4/6 启动新任务' { runner mission start --crew $crew --title '<下一批标题>' --goal-file "$root\runner\missions\<下一批>.md" --project '<project>' -q } | Out-String).Trim()
Write-Host "新任务已启动：$m（若后续步骤失败，禁止重跑本脚本！）" -ForegroundColor Cyan

# 5. 软捕获按批挂载（不因失败提前退出；主审查失败自动尝试备用）
$ErrorActionPreference = 'Continue'
$remediations = @()
$reviewerFallbackCmd = "runner mission add-role $m <rt-reviewer-pi> --handle reviewer --runtime pi --model <备模型> --effort high --task-file `"$root\runner\review-tasks\<下一批>.md`""
$reviewerRemQueued = $false
Write-Host '== 5/6 挂载独立审查者'
runner mission add-role $m <rt-reviewer> --handle reviewer --runtime codex --model <主模型> --effort high --task-file "$root\runner\review-tasks\<下一批>.md" | Out-Host
if ($LASTEXITCODE) {
    Write-Host '【审查降级】主审查通道失败，尝试备用通道...' -ForegroundColor Yellow
    runner mission add-role $m <rt-reviewer-pi> --handle reviewer --runtime pi --model <备模型> --effort high --task-file "$root\runner\review-tasks\<下一批>.md" | Out-Host
    if ($LASTEXITCODE) {
        $remediations += $reviewerFallbackCmd
        $reviewerRemQueued = $true
    }
}
# 其他单批辅助角色同理软捕获，失败则追加单行命令到 $remediations

# 6. 强制全量验活（基于实际快照生成补救命令；异常返回退出码 2）
Write-Host '== 6/6 全量核对槽位状态'
$snapRaw = runner mission show $m --json
if ($LASTEXITCODE -or -not $snapRaw) {
    Write-Host "警告：无法读取新任务 $m 状态！新任务已启动，禁止重跑本脚本，请手动核对：" -ForegroundColor Red
    Write-Host "  runner mission show $m --json" -ForegroundColor Yellow
    $remediations | ForEach-Object { Write-Host "  $_" -ForegroundColor Yellow }
    exit 2
}
try {
    $snap = ($snapRaw | Out-String) | ConvertFrom-Json
} catch {
    Write-Host "警告：新任务 $m 快照 JSON 解析失败！禁止重跑本脚本，请手动核对：" -ForegroundColor Red
    Write-Host "  runner mission show $m --json" -ForegroundColor Yellow
    $remediations | ForEach-Object { Write-Host "  $_" -ForegroundColor Yellow }
    exit 2
}
$live = @{}; $sessIds = @{}
foreach ($s in $snap.sessions) { $live[$s.handle] = $s.status; $sessIds[$s.handle] = $s.id }
$missing = @()
foreach ($h in $expectedHandles) {
    if (-not $live.ContainsKey($h)) {
        $missing += "$h(missing)"
        if ($h -eq 'reviewer' -and -not $reviewerRemQueued) {
            $remediations += $reviewerFallbackCmd; $reviewerRemQueued = $true
        } elseif ($h -ne 'reviewer') {
            $remediations += "runner mission show $m --json  # 槽位 $h 缺失，请核对后补挂或排查"
        }
    } elseif ($live[$h] -ne 'running') {
        $missing += "$h($($live[$h]))"
        if ($sessIds[$h]) {
            $remediations += "runner session restart $($sessIds[$h])  # 重启异常槽位 $h（先 runner mission show $m --json 查原因）"
        } else {
            $remediations += "runner mission show $m --json  # 核对异常槽位 $h"
        }
    }
}
foreach ($h in ($live.Keys | Sort-Object)) {
    if (($expectedHandles -notcontains $h) -and ($live[$h] -ne 'running')) {
        $missing += "$h($($live[$h]))"
        if ($sessIds[$h]) {
            $remediations += "runner session restart $($sessIds[$h])  # 重启名单外异常槽位 $h（先 runner mission show $m --json 查原因）"
        } else {
            $remediations += "runner mission show $m --json  # 核对名单外异常槽位 $h"
        }
    }
}
if ($missing.Count -gt 0 -or $remediations.Count -gt 0) {
    Write-Host "警告：以下槽位缺失或异常：$($missing -join ', ')" -ForegroundColor Red
    Write-Host "新任务 $m 已启动，禁止重跑本脚本！请只执行下方补救命令并告知新 coordinator：" -ForegroundColor Yellow
    $remediations | Select-Object -Unique | ForEach-Object { Write-Host "  $_" -ForegroundColor Yellow }
    exit 2
}
Write-Host "换班完成，全员在线：$((($live.Keys | Sort-Object)) -join ', ')" -ForegroundColor Green
# 可选：上上个旧 mission 顺利收口后归档（软捕获）：runner mission archive <上上个前缀>
```

### macOS / Linux Bash：`runner/shifts/shift-<下一批>.sh`

```bash
#!/usr/bin/env bash
set -euo pipefail
root="<项目绝对路径>"
old_prefix="<旧mission前缀>"
crew="<crew>"
expected_handles=("coordinator" "<其他持久槽位>" "reviewer") # 按本批实际填写

runner mission list -q | tr -d '\r' | grep -q "^${old_prefix}" || { echo "找不到运行中的旧任务 ${old_prefix}，已中止。"; exit 1; }
python3 -I "<技能目录绝对路径>/scripts/team_stats.py" --strict-startup --startup-files "$root/AGENTS.md" "$root/README.md" "$root/docs/STATUS.md" "$root/runner/crew-conventions.md" "$root/runner/missions/<下一批>.md" "$root/runner/tasks/<下一批>-<最大任务>.md"
runner crew update "$crew" --conventions-file "$root/runner/crew-conventions.md"
runner mission stop "$old_prefix"
m=$(runner mission start --crew "$crew" --title "<下一批标题>" --goal-file "$root/runner/missions/<下一批>.md" --project "<project>" -q | tr -d '\r\n')
echo "新任务已启动：$m（若后续步骤失败，禁止重跑本脚本！）"

set +e
remediations=()
rev_cmd="runner mission add-role $m <rt-reviewer-pi> --handle reviewer --runtime pi --model <备模型> --effort high --task-file \"$root/runner/review-tasks/<下一批>.md\""
if ! runner mission add-role "$m" <rt-reviewer> --handle reviewer --runtime codex --model <主模型> --effort high --task-file "$root/runner/review-tasks/<下一批>.md"; then
  echo "【审查降级】主审查通道失败，尝试备用通道..."
  if ! runner mission add-role "$m" <rt-reviewer-pi> --handle reviewer --runtime pi --model <备模型> --effort high --task-file "$root/runner/review-tasks/<下一批>.md"; then
    remediations+=("$rev_cmd")
  fi
fi
# 其他单批辅助角色同理软捕获，失败则追加单行命令到 remediations

snap=$(runner mission show "$m" --json)
show_rc=$?
extra_rems=""
if [ ${#remediations[@]} -gt 0 ]; then
  extra_rems=$(printf '%s\n' "${remediations[@]}")
fi
if [ $show_rc -ne 0 ] || [ -z "$snap" ]; then
  echo "警告：无法读取新任务 $m 状态！新任务已启动，禁止重跑本脚本，请手动核对："
  echo "  runner mission show $m --json"
  if [ -n "$extra_rems" ]; then
    printf '%s\n' "$extra_rems" | sed 's/^/  /'
  fi
  exit 2
fi
MISSION_ID="$m" EXPECTED="${expected_handles[*]}" REV_CMD="$rev_cmd" EXTRA_REMS="$extra_rems" python3 -c '
import json, os, sys
mid = os.environ["MISSION_ID"]
rev_cmd = os.environ["REV_CMD"]
rems = [line for line in os.environ.get("EXTRA_REMS", "").splitlines() if line.strip()]
try:
    data = json.load(sys.stdin)
except ValueError as exc:
    print("警告：新任务 {} 快照 JSON 解析失败（{}）！禁止重跑本脚本，请手动核对：".format(mid, exc))
    print("  runner mission show {} --json".format(mid))
    for r in rems:
        print("  " + r)
    sys.exit(2)
sessions = {x.get("handle"): x for x in (data.get("sessions") or []) if x.get("handle")}
expected = os.environ["EXPECTED"].split()
expected_set = set(expected)
miss = []
for h in expected:
    info = sessions.get(h)
    if not info:
        miss.append("{}(missing)".format(h))
        if h == "reviewer":
            if rev_cmd not in rems:
                rems.append(rev_cmd)
        else:
            rems.append("runner mission show {} --json  # 槽位 {} 缺失，请核对后补挂或排查".format(mid, h))
    elif info.get("status") != "running":
        miss.append("{}({})".format(h, info.get("status")))
        sid = info.get("id")
        if sid:
            rems.append("runner session restart {}  # 重启异常槽位 {}（先 runner mission show {} --json 查原因）".format(sid, h, mid))
        else:
            rems.append("runner mission show {} --json  # 核对异常槽位 {}".format(mid, h))
for h, info in sorted(sessions.items()):
    if h not in expected_set and info.get("status") != "running":
        miss.append("{}({})".format(h, info.get("status")))
        sid = info.get("id")
        if sid:
            rems.append("runner session restart {}  # 重启名单外异常槽位 {}（先 runner mission show {} --json 查原因）".format(sid, h, mid))
        else:
            rems.append("runner mission show {} --json  # 核对名单外异常槽位 {}".format(mid, h))
if miss or rems:
    if miss:
        print("警告：以下槽位缺失或异常：" + ", ".join(miss))
    print("新任务 {} 已启动，禁止重跑本脚本！请只执行下方补救命令并告知新 coordinator：".format(mid))
    seen = set()
    for r in rems:
        if r not in seen:
            seen.add(r)
            print("  " + r)
    sys.exit(2)
print("换班完成，全员在线：" + ", ".join(sorted(sessions)))
' <<< "$snap"
exit $?
```

## 深度复盘与进化提案模板（周期/阶段/叫停时，团队内部消化后给使用者 ≤ 1 页）

```markdown
# 深度复盘与升级提案：<阶段/批次区间>

结论与推荐：<一句话说清诊断根因、建议路线与要不要换班>。

1. **归因结论**（附隔离实验/数据依据）：<什么真有效、什么撞了天花板、有无跨边界绕路或自造伪约束>
2. **经验沉淀与排毒**：<新增/修订了哪几条已证实做法；删除了哪几条被推翻条目或绕路 hack>
3. **五项条件清扫核查**：
   - 首轮上下文（现 `<X> KB` / 上限 35 KB）：<正常 / 已压缩归档……>
   - 僵尸或闲置槽位（忙时 < 10%）：<无 / 裁掉或停挂……>
   - 废弃分支、worktree 与旧 mission：<无 / 清理清单……>
   - 规则下沉脚本（Guides→Sensors）：<把哪条文字规则写成了自动检查并删了旧条文>
   - 降级通道回切：<无降级 / 申请切回……>
4. **下一阶段团队调整**：<原地续跑 / 单槽刷新 / 整队换班脚本路径>
```

## runner/advice/<批次或主题>.md（仅 coordinator 发起的方案/复盘盲评用）

日常开发者点对点快检走消息不写本文件。

```markdown
# 顾问盲评：<批次/主题>（<日期>）

先写的独立想法：<只看产出与外部标杆，不看团队自评，3–5 行>

| # | 改什么 | 为什么 | 怎么看出改对了 | coordinator 答复 |
|---|---|---|---|---|
| 1 | <……> | <……> | <……> | <采纳 / 不采纳+理由（挂起硬伤叠层时须在短进展曝光）> |
```

## runner/review-tasks/<批次>.md（独立审查任务）

```markdown
# 独立验收：<批次编号>（<任务编号列表>）

- 加入后先读本文件并结束本轮；coordinator 发“开始审查”再开工，被别的消息唤醒不提前动。
- 依据：<确认单路径及条目>、<任务文件目录>；提交、基线与工作树以“开始审查”消息为准。
- **产品类任务**：按 dev-acceptance 逐条实跑复核代码、测试、越界与证据。
- **探索类任务（轻量审计）**：不审代码风格；核对结论依据、对照图与基线哈希真伪、数字与原始输出一致、许可原文与署名、实际花费，以及是否违规把内部自评写成“使用者认可/过关”。
- 证据：<证据目录>/；报告新建在 <审查目录>/。只读：不安装、不下载、不改代码或已有文件，可跑只读复核命令。审完汇报 coordinator 后停下。
```

## 按需：主题手艺手册头（长周期项目按需启用，≤ 6 KB）

```markdown
# <主题> 手艺手册（≤ 6 KB）

每条写：做法 → 为什么 → 依据 → 状态。**状态仅两种**：`已证实`（使用者亲验认可，或独立可重跑的外部目标基准通过）/ `待证实`（仅团队自评）。被推翻的做法直接删正文（需防重踩记 1 行进 pitfalls）。**严禁把规避己方代码或上游管线缺陷的临时绕路 hack 写入本手册。**
```

## runner/README.md

```markdown
# <项目名> 的 Runner 团队

| 槽位 | 归属（持久/单批） | 角色 | 运行时 | 模型 | 强度 | 关联技能 | 用处 |
|---|---|---|---|---|---|---|---|

crew：`<crew>`。搭建日期：<YYYY-MM-DD>，Runner <版本>，runner-team <版本>。

## 重建持久 crew
<role create（不存在时）、crew create、crew add 完整命令>

## 单批挂载角色（审查 / 辅助 / secretary，均不进持久 crew）
<主备 reviewer、按需 verifier/researcher、可选 secretary 的 add-role 与 remove-role 命令>

## 日常运维速查
- 改约定/角色/模型要 `crew update` / `role update` / `crew set` 才对新会话生效；备份 `runner crew export <crew> -o runner/<crew>.crew.toml`。
- 单槽刷新或急停：先 `runner mission show <id> --json` 查会话 ID（`session list` 不列 mission 槽位），再 `runner session stop/resume/restart <session_id>`。
```
