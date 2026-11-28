#!/bin/sh
# Sequential batch (GPU serial). Usage: sh run_batch.sh <eval_root> <rev> <task:arm>...
ROOT="$1"; REV="$2"; shift 2
PY="D:/conda/envs/skillmarket/python.exe"
HERE="$(cd "$(dirname "$0")" && pwd)"
for job in "$@"; do
  task="${job%%:*}"; arm="${job##*:}"
  "$PY" "$HERE/run_ab.py" "$task" "$arm" "$ROOT/runs/$task-$arm" --rev "$REV"
done
"$PY" "$HERE/audit_ab.py" "$ROOT"
