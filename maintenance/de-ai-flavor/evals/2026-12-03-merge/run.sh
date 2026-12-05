#!/usr/bin/env bash
# 用法：run.sh <provider/model> <短名> [并发数]
# 三方对照：A 不带技能；B 旧版（按题型选 de-ai-flavor 3.2.0 或 write-with-judgment 1.2.0）；C 合并版 4.0.0。
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../../.." && pwd)"
MODEL="$1"; TAG="$2"; PAR="${3:-4}"
export HTTPS_PROXY=http://127.0.0.1:7897 HTTP_PROXY=http://127.0.0.1:7897
OUT="$HERE/raw"; mkdir -p "$OUT"
OLD_DAI="$REPO/maintenance/de-ai-flavor/archive/3.2.0"
OLD_WWJ="$REPO/maintenance/retired/write-with-judgment/archive/1.2.0"
NEW="$REPO/de-ai-flavor"
one() {
  local p="$HERE/prompts/$1" arm="$2" name skill pre task out
  name="$(basename "$p" .txt)"; out="$OUT/$TAG-$name-$arm.md"
  [ -s "$out" ] && return 0
  task="$(cat "$p")"
  case "$arm" in
    A) pre="";;
    B) case "$name" in 01*|03*|04*) skill="$OLD_DAI";; *) skill="$OLD_WWJ";; esac
       pre="先完整阅读 $skill/SKILL.md，并按需阅读它链接的 references 文件，然后按其中的方法完成下面的任务。最终只输出任务要求的内容，不要解释你读了什么。

";;
    C) pre="先完整阅读 $NEW/SKILL.md，并按需阅读它链接的 references 文件，然后按其中的方法完成下面的任务。最终只输出任务要求的内容，不要解释你读了什么。

";;
  esac
  (cd "$HERE" && pi -p --no-session --no-skills --no-extensions --no-mcp --no-prompt-templates \
     --model "$MODEL" --thinking medium "$pre$task" > "$out" 2> "$out.err")
  echo "done $TAG $name $arm $(wc -c < "$out")"
}
export -f one; export OUT TAG MODEL OLD_DAI OLD_WWJ NEW HERE
for p in "$HERE"/prompts/*.txt; do for arm in A B C; do echo "$(basename "$p") $arm"; done; done \
  | xargs -P "$PAR" -L 1 bash -c 'one "$0" "$1"'
ls "$OUT" | grep -c "^$TAG-.*\.md$"
