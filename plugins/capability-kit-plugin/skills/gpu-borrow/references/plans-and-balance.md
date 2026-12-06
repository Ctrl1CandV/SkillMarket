# Colab 的额度、余额与规则

核对于 2026-12-06。Google 官方来源：[Colab FAQ](https://research.google.com/colaboratory/faq.html)、[Google AI Pro 权益](https://support.google.com/googleone/answer/14534406)、[Google AI Ultra 权益](https://support.google.com/googleone/answer/16286513)、[Google Developer Program 权益说明](https://developers.google.com/profile/help/benefits)。标“第三方”的数字来自社区实测或评测文章，Google 不公布，会变。给用户报价前让用户看自己的 `colab usage` 和订阅页。

## 计算单元从哪来

| 来源 | 每月计算单元 | 另外得到什么 |
|---|---|---|
| 免费 | 无 | 资源不保证，GPU 很受限，会话最长约 12 小时，空闲会断 |
| Google AI Pro 订阅 | 200 | 付费档的 GPU 和大内存 |
| Google AI Ultra 订阅 | 1,000 或 2,000，看档位 | 高端 GPU，后台执行（关掉浏览器也继续跑） |
| Colab Pro、Pro+、按量购买 | 第三方：Pro 每月 100 单元约 $9.99，Pro+ 每月约 $49.99，按量 100 单元约 $9.99 | Pro+ 有后台执行和高端 GPU |

- Google AI 订阅的 Colab 权益自动加在同一个 Google 账号上，不用在 Colab 里另外开通；免费试用期内没有，只在 Colab 开放付费的国家和地区生效；Google One 家庭组成员不能共享。
- 订阅和 Colab 自己的 Pro、Pro+ 可以同时有，计算单元加进同一个余额，但每月到账的日期各自不同。
- 第三方：计算单元 90 天后过期，先用旧的。
- 余额用完后，账号回到免费档的规则，正在跑的运行时可能被终止。

## 怎么查余额和消耗

| 想看什么 | 在哪看 |
|---|---|
| 余额、当前消耗速率、正在运行的分配数 | `colab usage`（原生 Windows 用包装命令） |
| 订阅档位、购买计算单元 | 任意 Colab 笔记本底部的 “Colab paid products” 链接，或 `colab pay` 打开同一页 |
| Google AI 订阅本身 | Google One 的订阅管理；Colab 网页的 Settings 里也能看到订阅 |
| 有没有没停掉的机器 | `colab sessions`；网页上的残留实例由用户在 Colab 页面释放 |

算账方法：开机后马上 `colab usage` 读速率 × 预计小时数，再加下载权重、装环境的时间。机器空闲也在扣，跑完立刻 `stop`。停机后速率立刻归零，但余额要过几分钟才扣下来，所以停机后马上看到的余额偏高。2026-12-06 实测：T4 1.32/小时，L4 2.73/小时。

## 运行时长

- 一般最长 12 小时，看资源情况和使用习惯，会更短。
- Pro+ 在计算单元足够时可以连续执行到 24 小时，只有代码停下后才算空闲超时。Ultra 的后台执行按官方说法同样适合长训练。
- 计算单元用完时后端会终止。长任务一律写检查点、能续跑。

## 不能做的事

Colab FAQ 列出的禁止项（所有托管运行时）：与交互计算无关的文件托管、媒体分发或网页服务；种子和 P2P 文件分享；连接远程代理；挖矿；拒绝服务攻击；破解密码；用多个账号绕过访问或用量限制；制作深度伪造；用容器等手段绕过反滥用策略。服务条款另外禁止把 Colab 转售、出租或提供给第三方使用。

免费档、或计算单元余额不为正时，另外禁止并可能随时终止：SSH、远程桌面之类的远程控制；绕开笔记本、主要通过网页界面使用；国际象棋训练；运行分布式计算节点。有正的余额时这些限制解除，但上面所有档位都禁止的事仍然禁止。

## 另一条路：用 Google Cloud 赠金租 GPU（本插件未接入）

Google AI Pro、Ultra 5x、Ultra 20x 每月分别有 $10、$40、$100 的 Google Cloud 赠金（在 [Google Developer Program 权益页](https://me.developers.google.com/benefits) 领取，见 `capability-route` 的 [Gemini 安装与 key](../../capability-route/references/gemini-setup.md#3-用户本人领取赠金并配置-key)）。官方说明里赠金可用于 Gemini API 以及其他符合条件的 Google Cloud 产品，有一份折扣排除清单。理论上可以拿它开 Compute Engine 的 GPU 虚拟机或 Colab Enterprise，资源有保证、没有 Colab 的用量限制，但计费按 Cloud 价格、需要用户自己配项目和配额。本插件没有接入、也没实测过这条路；用户问起时如实说明，由用户在 Cloud 控制台操作。
