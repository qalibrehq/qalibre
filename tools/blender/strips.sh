# Composes every scarf colour, then packs each clip into one horizontal strip for the app.
B="C:/Program Files/Blender Foundation/Blender 5.2/blender.exe"; cd "$(dirname "$0")"
"$B" -b -P compose.py -- "$(pwd -W)/live" "$(pwd -W)/comp" 2>&1 | grep -E "composed|Error|Traceback"
OUT=C:/Users/eobi6/qalibre/assets/wander/live
for d in comp/*/; do k=$(basename $d); mkdir -p $OUT/$k
  for c in idle turn walk show; do n=$(ls comp/$k/$c | wc -l)
    ffmpeg -loglevel error -y -framerate 1 -i comp/$k/$c/%03d.png -vf "tile=${n}x1" -frames:v 1 -c:v libwebp -quality 82 -pix_fmt yuva420p $OUT/$k/$c.webp
  done; done
du -sh $OUT/*
