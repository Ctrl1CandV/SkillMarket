#!/usr/bin/env bash
# run-directed.sh <输出目录> <题目> <方向名>...   不带技能，题目后面附 directions/<方向名>.txt 里指定的形式方向
set -u
OUT="$1"; T="$2"; shift 2
S="$(cd "$(dirname "$0")" && pwd)"
E="$(cd "$(dirname "$0")/../2026-12-03-blind" && pwd)"   # 题目沿用盲评的三份 prompts
export HTTPS_PROXY=http://127.0.0.1:7897 HTTP_PROXY=http://127.0.0.1:7897
TAIL="交付要求：成品放在当前目录，入口是 index.html；可以内联 CSS 和 JS，也可以带同目录的资源文件；不依赖外网资源；桌面和手机宽度都要能正常看。不需要向我确认，直接做完。"
one() {
  local name="$1" d="$OUT/$1"
  for n in 1 2 3; do
    rm -rf "$d"; mkdir -p "$d/work"
    (cd "$d/work" && timeout 1800 pi -p --mode json --no-session --no-skills --no-extensions --no-mcp --no-prompt-templates --no-context-files \
      --model openai-codex/gpt-6.2-sol --thinking high "$(cat "$E/prompts/$T.txt")

$(cat "$S/directions/$name.txt")

$TAIL" > ../events.jsonl 2> ../err.log < /dev/null)
    if [ -s "$d/work/index.html" ] && ! tail -c 4000 "$d/events.jsonl" | grep -qiE "fetch failed|ECONNRESET|socket disconnected|ETIMEDOUT|\"stopReason\":\"error\"" && ! grep -qiE "fetch failed|ECONNRESET" "$d/err.log"; then echo "ok $name (try $n)"; return 0; fi
    echo "retry $name after try $n"; sleep 15
  done
  echo "FAILED $name"
}
for x in "$@"; do one "$x" & done; wait
