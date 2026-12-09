#!/usr/bin/env bash
# Run a Blender script headless: art/run.sh <script-name-in-art/scripts> [args...]
# Needs Blender 5.3 (set BLENDER to override).
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
HERE="$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)"
script="$1"; shift
exec "$BLENDER" -b --factory-startup --python-exit-code 1 -P "$HERE/scripts/$script" -- "$@"
