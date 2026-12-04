#!/usr/bin/env bash
# 用法：run.sh <臂 A|B|C> [并发数]    A 不带技能；B 旧版（HEAD 导出）；C 修订版（工作区）
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$HERE/../../../.." && pwd)"
ARM="$1"; PAR="${2:-3}"
export HTTPS_PROXY=http://127.0.0.1:7897 HTTP_PROXY=http://127.0.0.1:7897 npm_config_registry=https://registry.npmmirror.com
TAIL="交付要求：成品放在当前目录，入口是 index.html；可以内联 CSS 和 JS，也可以带同目录的资源文件；不依赖外网资源；桌面和手机宽度都要能正常看。不需要向我确认，直接做完。"
one() {
  local t="$1" dir pre skills
  dir="$HERE/runs/$t-$ARM"; [ -s "$dir/index.html" ] && { echo "skip $t $ARM"; return 0; }
  mkdir -p "$dir"
  case "$ARM" in
    A) pre="";;
    B) skills="$HERE/skills-old";;
    C) skills="$REPO";;
  esac
  [ "$ARM" != A ] && pre="开始前先完整阅读 $skills/frontend-craft/SKILL.md，按它的指引完成（包括它要求读的参考文件和可以取用的 assets；它提到的 product-design 技能在 $skills/product-design/）。不要读取这两个目录之外的其他技能或评测资料。

"
  local n=1
  while :; do
    (cd "$dir" && pi -p --no-session --no-skills --no-extensions --no-mcp --no-prompt-templates \
       --model openai-codex/gpt-6.2-sol --thinking high "$pre$(cat "$HERE/prompts/$t.txt")

$TAIL" > "$dir/_pi.out" 2> "$dir/_pi.err")
    [ -s "$dir/index.html" ] && break
    grep -qiE "fetch failed|ECONNRESET|socket|ETIMEDOUT" "$dir/_pi.err" || break
    [ "$n" -ge 4 ] && break
    n=$((n+1)); sleep 20
  done
  echo "done $t $ARM $( [ -s "$dir/index.html" ] && wc -c < "$dir/index.html" || echo NO-INDEX )"
}
export -f one; export HERE REPO ARM TAIL
for p in "$HERE"/prompts/*.txt; do basename "$p" .txt; done | xargs -P "$PAR" -I{} bash -c 'one "$0"' {}
