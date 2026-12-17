#!/bin/bash
set -eu
node motion/render.mjs
assets=${OUTPUT:-parkpilot/static/app}
ffmpeg -loglevel error -y -framerate 48 -i /tmp/drive/%d.jpg -vcodec libx264 -crf 16 -pix_fmt yuv420p -movflags +faststart -preset fast "$assets/arrival.mp4"
ffmpeg -loglevel error -y -framerate 48 -i /tmp/drive/%d.jpg -vcodec libvpx-vp9 -row-mt 1 -cpu-used 5 -b:v 0 -crf 21 -pix_fmt yuv420p "$assets/arrival.webm"
convert /tmp/drive/192.jpg -quality 93 "$assets/parked.webp"
