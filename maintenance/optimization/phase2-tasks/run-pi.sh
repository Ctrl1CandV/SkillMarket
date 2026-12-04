#!/usr/bin/env bash
# 用法：run-pi.sh <任务书文件名(不含路径)> <模型，如 gpt-6.2-sol> <日志名>
# 网络中断（fetch failed / ECONNRESET）时自动续跑，最多 5 次；续跑时提示先检查已完成的部分。
set -u
REPO="D:/Program Project/SkillMarket"
LOGDIR="C:/Users/LiuYiJie/AppData/Local/Temp/claude/1fa692b690ee79a0/a33a1fb0-a876-424e-bfbe-731d9f1afc62/scratchpad/p2/logs"
mkdir -p "$LOGDIR"
export HTTPS_PROXY=http://127.0.0.1:7897 HTTP_PROXY=http://127.0.0.1:7897
export PYTHONUTF8=1
cd "$REPO" || exit 1
TASK="maintenance/optimization/phase2-tasks/$1"
BASE="请完整执行这份任务书：先读 maintenance/optimization/phase2-tasks/00-common.md，再读 $TASK，逐项完成并按要求写报告。不需要向我确认，做完后用几行话总结。"
RESUME="注意：这份任务书之前执行到一半时因网络中断退出，工作区里可能已经有一部分改动。先对照任务书逐项检查现状（看文件和 git diff），已经完成并验证过的不要重做，接着把剩下的做完，最后写出完整报告。"
n=1
while :; do
  PROMPT="$BASE"; [ "$n" -gt 1 ] && PROMPT="$BASE $RESUME"
  pi -p --no-session --no-skills --no-extensions --no-mcp --no-prompt-templates \
    --model "openai-codex/$2" --thinking high "$PROMPT" \
    > "$LOGDIR/$3.out" 2> "$LOGDIR/$3.err"
  rc=$?
  echo "attempt=$n exit=$rc task=$1" >> "$LOGDIR/$3.out"
  [ "$rc" -eq 0 ] && break
  grep -qiE "fetch failed|ECONNRESET|socket|ETIMEDOUT|network" "$LOGDIR/$3.err" || break
  [ "$n" -ge 5 ] && break
  n=$((n+1)); sleep 20
done
tail -c 1500 "$LOGDIR/$3.out"
exit "$rc"
