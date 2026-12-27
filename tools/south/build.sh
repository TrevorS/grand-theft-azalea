#!/bin/sh
# Rebuilds data/so from public downloads. The laser survey is large: expect it to take most of the time,
# and leave plenty of disk and memory free. Writes to $OUT (default ../../data/so).
set -e
cd "$(dirname "$0")"
for step in fetch_overture fetch_osm fetch_naip "fetch_lidar 10" streets buildings trees tiles overview canopy features places globe; do
  echo "== $step"
  set -- $step
  python3 "$1.py" $2
done
