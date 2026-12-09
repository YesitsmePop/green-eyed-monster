#!/usr/bin/env bash
# Render every character animation and pack them into public/assets/sprites/<name>.png (+ manifest.json).
set -e
cd "$(dirname "$0")/.."
R="$(pwd -W 2>/dev/null || pwd)/art/renders"
OUT="$(pwd -W 2>/dev/null || pwd)/public/assets/sprites"
mkdir -p "$OUT"
declare -A ANIMS=( [othello]="idle,run,climb,jump,throw,hurt" [iago]="idle,throw,walk,climb,kneel" [desdemona]="idle" )
declare -A COUNT=( [idle]=6 [run]=8 [walk]=8 [climb]=8 [jump]=2 [throw]=5 [hurt]=1 [kneel]=1 )
render() { kind=$1; tier=$2
  art/run.sh characters.py $kind $tier ${ANIMS[$kind]} 2>&1 | grep -E "Error|Traceback" && exit 1
  files=()
  for an in ${ANIMS[$kind]//,/ }; do for ((i=0;i<${COUNT[$an]};i++)); do files+=("$R/${kind}_t${tier}/${an}_$(printf %02d $i).png"); done; done
  art/run.sh pack.py sheet "$OUT/${kind}-t${tier}.png" 120 144 "${files[@]}" 2>&1 | grep -E "Error|Traceback" && exit 1
  true
}
for t in 0 1 2 3 4; do render othello $t; done
render iago 0
render desdemona 0
python art/make_manifest.py
