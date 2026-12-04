#!/usr/bin/env bash
# run-skill.sh <输出目录> <技能所在目录|none> <题目>...   在仓库外的空目录里跑，关掉上下文文件；网络中断自动重跑
set -u
OUT="$1"; SK="$2"; shift 2
E="$(cd "$(dirname "$0")/../2026-12-03-blind" && pwd)"   # 题目沿用盲评的三份 prompts
export HTTPS_PROXY=http://127.0.0.1:7897 HTTP_PROXY=http://127.0.0.1:7897
TAIL="交付要求：成品放在当前目录，入口是 index.html；可以内联 CSS 和 JS，也可以带同目录的资源文件；不依赖外网资源；桌面和手机宽度都要能正常看。不需要向我确认，直接做完。"
one() {
  local t="$1" d="$OUT/$t" pre=""
  [ "$SK" != none ] && pre="开始前先完整阅读 $SK/frontend-craft/SKILL.md，按它的指引完成（包括它要求读的参考文件和可以取用的 assets；它提到的 product-design 技能在 $SK/product-design/）。不要读取这两个目录之外的其他技能或评测资料。

"
  for n in 1 2 3; do
    rm -rf "$d"; mkdir -p "$d/work"
    (cd "$d/work" && pi -p --mode json --no-session --no-skills --no-extensions --no-mcp --no-prompt-templates --no-context-files \
      --model openai-codex/gpt-6.2-sol --thinking high "$pre$(cat "$E/prompts/$t.txt")

$TAIL" > ../events.jsonl 2> ../err.log)
    if [ -s "$d/work/index.html" ] && ! tail -c 4000 "$d/events.jsonl" | grep -qiE "fetch failed|ECONNRESET|socket disconnected|ETIMEDOUT|\"stopReason\":\"error\"" && ! grep -qiE "fetch failed|ECONNRESET" "$d/err.log"; then echo "ok $t (try $n)"; return 0; fi
    echo "retry $t after try $n"; sleep 15
  done
  echo "FAILED $t"
}
for t in "$@"; do one "$t" & done; wait
