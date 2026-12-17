#!/bin/bash
set -eu
assets=parkpilot/static/app
for finish in cobalt:0x124dbc ruby:0xa40c21 gold:0xffba04; do
  name=${finish%:*}
  export PAINT=${finish#*:}
  node motion/render.mjs
  ffmpeg -loglevel error -y -framerate 48 -i /tmp/drive/%d.jpg -vcodec libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart -preset fast "$assets/$name.mp4"
  convert /tmp/drive/192.jpg -quality 93 "$assets/$name.webp"
done
