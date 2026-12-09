#!/usr/bin/env bash
# Render tiles + all five backdrops and pack for the game:
#   public/assets/bg/bgN-far.jpg (1280x720), bgN-mid.png / bgN-fore.png (960x540, alpha)
set -e
cd "$(dirname "$0")/.."
W="$(pwd -W 2>/dev/null || pwd)"
R="$W/art/renders/env"; OUT="$W/public/assets/bg"; SP="$W/public/assets/sprites"
mkdir -p "$OUT"
art/run.sh environment.py tiles 2>&1 | grep -E "Error|Traceback" && exit 1
art/run.sh pack.py tile "$SP/ledge.png" "$R/ledge.png" 128 0 128 48 2>&1 | grep -E "Error|Traceback" && exit 1
art/run.sh pack.py tile "$SP/ladder.png" "$R/ladder.png" 0 32 48 32 2>&1 | grep -E "Error|Traceback" && exit 1
for n in 1 2 3 4 5; do
  art/run.sh environment.py stage $n 2>&1 | grep -E "Error|Traceback" && exit 1
  art/run.sh pack.py jpg "$OUT/bg$n-far.jpg" "$R/bg${n}_far.png" 84 2>&1 | grep -E "Error|Traceback" && exit 1
  for l in mid fore; do art/run.sh pack.py scale "$OUT/bg$n-$l.png" "$R/bg${n}_$l.png" 960 540 2>&1 | grep -E "Error|Traceback" && exit 1; done
done
echo env ok
