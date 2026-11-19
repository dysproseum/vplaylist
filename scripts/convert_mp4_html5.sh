#!/bin/bash
# based on https://gist.github.com/yellowled/1439610
IN=$1
OUT=../mp4/$(echo $1 | sed 's/^\(.*\)\.[a-zA-Z0-9]*$/\1/')

# webm
#ffmpeg -i "$IN" -f webm -vcodec libvpx -acodec libvorbis -ab 128000 -crf 22 -s 640x360 "$OUT.webm"

# mp4
#ffmpeg -i "$IN" -acodec aac -strict experimental -ac 2 -ab 128k -vcodec libx264 -preset slow -f mp4 -crf 22 -s 640x360 "$OUT.mp4"

# mp4 plays in chrome
#ffmpeg -i "$IN" -n -acodec aac -b:a 400k -vcodec libx264 -preset medium -f mp4 -crf 18 -pix_fmt yuv420p -qcomp 0.8 -s 640x360 -x264-params ref=4 -profile:v baseline -level 3.1 -movflags +faststart "$OUT.mp4"

# ogg (if you want to support older Firefox)
#ffmpeg2theora $IN -o $OUT.ogv -x 640 -y 360 --videoquality 5 --audioquality 0  --frontend

# mp4 with aspect ratio check
WIDTH=$(ffprobe -loglevel error -select_streams v:0 -show_entries stream=width -of csv=s=,:p=0 "$IN")
HEIGHT=$(ffprobe -loglevel error -select_streams v:0 -show_entries stream=height -of csv=s=,:p=0 "$IN")

if [ $WIDTH -lt $HEIGHT ]; then
  echo "Vertical"
  # vertical
  # Calculate final dimensions
  #
  # 1620    x
  # ---- = ---
  # 1080   360
  #
  #DEST_HEIGHT=640
  DEST_WIDTH=360
  DEST_HEIGHT=$(($HEIGHT * $DEST_WIDTH / $WIDTH))
else
  echo "Horizontal"
  # horizontal
  # Calculate final dimensions
  #
  # 1620    x
  # ---- = ---
  # 1080   360
  #
  DEST_HEIGHT=360
  DEST_WIDTH=$(($WIDTH * $DEST_HEIGHT / $HEIGHT))
  if (( $DEST_WIDTH % 2 == 0 )); then
    echo "Width is even"
  else
    echo "Width is odd"
    DEST_WIDTH=$(($DEST_WIDTH+1))
  fi
fi

# Pass 1: quick decode & scale
ffmpeg -nostdin -progress - -c:v libdav1d -i "$IN" -an \
  -vf format=yuv420p,scale=${DEST_WIDTH}:${DEST_HEIGHT}:flags=bilinear:force_divisible_by=2 \
  -c:v libx264 -preset ultrafast -crf 18 -pix_fmt yuv420p \
  /tmp/scaled_tmp.mp4

# Remux to MKV (fixes container index issues)
ffmpeg -nostdin -i "$IN" -c copy /tmp/remuxed.mkv

# Handle opus condition to prevent ffmpeg deadlock with decoding.
AUDIO_CODEC=$(ffprobe -v error -select_streams a:0 -show_entries stream=codec_name -of csv "$IN")
if [ "$AUDIO_CODEC" = "opus" ]; then
  # Extract Opus packets to Ogg (no decode, just repackaging)
  ffmpeg -nostdin -i /tmp/remuxed.mkv -vn -c:a copy /tmp/audio.opus

  # Decode with opusdec (bypasses ffmpeg's broken native decoder)
  opusdec /tmp/audio.opus /tmp/audio_raw.pcm

  # Encode PCM to AAC
  ffmpeg -nostdin -f s16le -ar 48000 -ac 2 -i /tmp/audio_raw.pcm \
    -acodec aac -b:a 400k /tmp/audio_tmp.m4a

  rm /tmp/audio.opus /tmp/audio_raw.pcm
else
  # Normal audio ffmpeg handles fine
  ffmpeg -nostdin -i "$IN" -vn -acodec aac -b:a 400k /tmp/audio_tmp.m4a
fi

# Pass 2a: extract audio (fast, no video decode)
ffmpeg -nostdin -progress - -err_detect ignore_err -fflags +discardcorrupt \
  -i /tmp/remuxed.mkv -vn -acodec aac -b:a 400k /tmp/audio_tmp.m4a

# Pass 2b: mux video + audio (both simple files, known durations)
ffmpeg -nostdin -progress - -loglevel error \
  -i /tmp/scaled_tmp.mp4 -i /tmp/audio_tmp.m4a \
  -map 0:v -map 1:a \
  -c:v libx264 -preset medium -crf 18 \
  -profile:v main -level 4.1 \
  -c:a copy \
  -movflags +faststart "$OUT.mp4"

rm /tmp/scaled_tmp.mp4 /tmp/audio_tmp.m4a /tmp/remuxed.mkv
