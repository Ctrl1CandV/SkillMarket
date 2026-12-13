# 通道盘点的参数和输出

`<skill>` 指 `capability-route` 的 `SKILL.md` 所在目录。在项目目录运行：

```text
python -I "<skill>/scripts/inventory.py"
python -I "<skill>/scripts/inventory.py" --json
python -I "<skill>/scripts/inventory.py" --only gemini,colab --json
```

默认查所有通道。`--only` 接受 `local,gemini,colab,gpt,docvision,imagecraft,meshcraft` 中的逗号分隔项。Gemini 的 `credential` 检查 CLI 自身凭据，`env_file` 默认检查 `~/.config/gemini-api/.env`，只报告数量、所选变量名或错误。`--env-file .env` 改查指定文件，`--key-index 2` 指定 `GEMINI_API_KEY2`。显式指定文件或编号时，候选路线只看所选文件的检查结果和 CLI 是否可执行，不以其他凭据替代。规则见 [gemini-setup.md](gemini-setup.md)。盘点不会搜索项目 `.env`、启动 Colab CLI 或 `uvx`、安装、下载、写文件或发 API 请求。Gemini `whoami` 本地报告凭据来源，Codex `login status` 本地报告登录模式；脚本不输出原始响应或读取 Codex 认证文件。docvision 只检查显式配置或插件约定的凭据文件是否存在，不打开文件、不回查项目 `.env`，也不判断 token 是否有效。

`OK` 表示该检查达到本地前提，`MISS` 表示没有达到，`INFO` 表示环境信息、未检查、状态无法确认或探测异常。结算余额、账号权限、模型权重、服务状态和实际推理不在本地盘点范围。`现在能做什么` 列出有本地依据的候选和待确认项，不保证账号可以立即调用。显卡探测优先用 `nvidia-smi`（包括 WSL 驱动目录）。无法访问和系统未枚举到显卡分开报告；两者都不代表其他环境没有 GPU。

## JSON 结构

- `schema`：固定 `capability-kit.inventory/1`。
- `groups`：对象，只包含实际选择的分组。每个检查是 `{ "status": "OK" | "MISS" | "INFO", "detail": "说明" }`。当前检查 ID：
  - `local`：`os`, `python`, `node`, `uv`, `ffmpeg`, `gpu`
  - `gemini`：`cli`, `credential`, `environment`, `env_file`
  - `colab`：`uv`, `uvx`, `token`
  - `gpt`：`cli`, `login`
  - `docvision`：`entry`, `core_env`, `mineru_env`, `paddle_env`, `models`, `paddle_token_file`
  - `imagecraft`：`binding`, `comfy_root`
  - `meshcraft`：`sculta`, `hullyeah`, `bonedry`（只查 PATH 与默认安装目录，不触发 `npx` 下载）
- `routes`：固定九行，每行有 `id`、`task`、`available`、`missing`。后两者是字符串数组，分别是有本地依据的候选以及仍缺的条件。`id` 顺序为 `read`, `figures`, `image`, `mesh3d`, `video`, `music`, `speech`, `transcribe`, `gpu`；不要用中文说明做程序判断。只查部分分组时，未查通道不会判为就绪。

检查失败不改变盘点程序的退出码；有效参数返回 `0`，无效参数返回 `2`。不向输出转发异常原文，因为其中可能带路径或凭据。Windows Colab 的检查只读加密文件并在当前用户的内存中解密，报告 scope 数量和是否存有刷新 token，不代表 token 仍有效。其他系统让用户用官方 CLI 确认登录。旧的 Colab 检查可能通过 `uvx` 触发准备运行环境，这里不运行它，也不提供在线安装或认证测试模式。
