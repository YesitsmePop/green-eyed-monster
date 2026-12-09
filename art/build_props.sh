#!/usr/bin/env bash
# Render props and pack them into public/assets/sprites/<prop>.png.
set -e
cd "$(dirname "$0")/.."
W="$(pwd -W 2>/dev/null || pwd)"
R="$W/art/renders/props"; OUT="$W/public/assets/sprites"
declare -A N=( [cask]=1 [handkerchief]=6 [sword]=1 [whisper]=4 [lantern]=3 [candle]=4 [desdemona-dead]=1 )
declare -A SZ=( [cask]="64 64" [handkerchief]="64 64" [sword]="32 128" [whisper]="64 64" [lantern]="48 64" [candle]="32 64" [desdemona-dead]="240 100" )
for p in "${!N[@]}"; do
  art/run.sh props.py $p 2>&1 | grep -E "Error|Traceback" && exit 1
  files=(); for ((i=0;i<${N[$p]};i++)); do files+=("$R/${p}_$(printf %02d $i).png"); done
  art/run.sh pack.py sheet "$OUT/$p.png" ${SZ[$p]} "${files[@]}" 2>&1 | grep -E "Error|Traceback" && exit 1
done
python art/make_manifest.py
