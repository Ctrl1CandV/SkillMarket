#!/usr/bin/env bash
# 用法：run.sh <臂 A|B|C> [并发数]    A 不带技能；B 旧版（skills-old/）；C 修订版（工作区）
# 换模型：MODEL=<provider/model> TAG=<名字> run.sh ...   产物放到 runs-<名字>/
# 只跑一题：ONLY=t1-roastery run.sh ...
# 每次运行的事件流存成 _events.jsonl（读了什么、跑了什么、写了几次），正常收尾后写 _pi.out 作标记。
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$HERE/../../../.." && pwd)"
ARM="$1"; PAR="${2:-3}"
MODEL="${MODEL:-openai-codex/gpt-6.2-sol}"; RUNS="runs${TAG:+-$TAG}"
export HTTPS_PROXY=http://127.0.0.1:7897 HTTP_PROXY=http://127.0.0.1:7897 npm_config_registry=https://registry.npmmirror.com
export FC_NODE_MODULES="${FC_NODE_MODULES:-D:/Program Project/VideoCraftLab/deps}"
TAIL="交付要求：成品放在当前目录，入口是 index.html；可以内联 CSS 和 JS，也可以带同目录的资源文件；不依赖外网资源；桌面和手机宽度都要能正常看。不需要向我确认，直接做完。"
one() {
  local t="$1" dir pre skills
  dir="$HERE/$RUNS/$t-$ARM"
  # 交付成立的条件：有 index.html、pi 正常收尾（有最终输出）、stderr 里没有网络错误。
  # 只看 index.html 会把断网打断的半成品当成交付。
  ended() { [ -s "$dir/_events.jsonl" ] && tail -n 1 "$dir/_events.jsonl" | grep -q '"type":"agent_settled","aborted":false' && ! tail -c 6000 "$dir/_events.jsonl" | grep -qiE 'fetch failed|ECONNRESET|socket disconnected|ETIMEDOUT|"stopReason":"error"'; }
  ok() { [ -s "$dir/index.html" ] && [ -s "$dir/_pi.out" ] && ! grep -qiE "fetch failed|ECONNRESET|socket|ETIMEDOUT" "$dir/_pi.err" 2>/dev/null; }
  ok && { echo "skip $t $ARM"; return 0; }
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
    (cd "$dir" && pi -p --mode json --no-session --no-skills --no-extensions --no-mcp --no-prompt-templates --no-context-files \
       --model "$MODEL" --thinking high "$pre$(cat "$HERE/prompts/$t.txt")

$TAIL" > "$dir/_events.jsonl" 2> "$dir/_pi.err" < /dev/null)
    ended && echo finished > "$dir/_pi.out"
    ok && break
    { grep -qiE "fetch failed|ECONNRESET|socket|ETIMEDOUT" "$dir/_pi.err" || tail -c 6000 "$dir/_events.jsonl" | grep -qiE 'fetch failed|ECONNRESET|socket disconnected|ETIMEDOUT|"stopReason":"error"'; } || break
    [ "$n" -ge 4 ] && break
    # 网络中断：保留错误日志，清掉半成品后整条重跑
    cp "$dir/_pi.err" "$dir/../_neterr-$t-$ARM-$n.log" 2>/dev/null
    find "$dir" -mindepth 1 -delete
    n=$((n+1)); sleep 20
  done
  echo "done $t $ARM $( ok && wc -c < "$dir/index.html" || echo NOT-DELIVERED )"
}
export -f one; export HERE REPO ARM TAIL MODEL RUNS
for p in "$HERE"/prompts/${ONLY:-*}.txt; do basename "$p" .txt; done | xargs -P "$PAR" -I{} bash -c 'one "$0"' {}
