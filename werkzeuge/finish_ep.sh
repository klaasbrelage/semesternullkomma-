#!/bin/bash
# usage: finish_ep.sh <id>
id=$1; D=/home/claude/studienfunk/dist/episodes
ffmpeg -hide_banner -loglevel error -y -i tts/$id.wav -af "aresample=44100:resampler=soxr,highpass=f=85,equalizer=f=280:t=q:w=1.2:g=-3,equalizer=f=3200:t=q:w=1.0:g=4,equalizer=f=6500:t=q:w=1.2:g=2.5,acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2,loudnorm=I=-16:TP=-1.2:LRA=9" -ac 1 -ar 44100 -c:a libmp3lame -b:a 64k $D/$id.mp3
python3 - "$id" <<'PY'
import json,sys
id=sys.argv[1]; t=json.load(open(f"tts/{id}.json"))
js=f"/* Audiodatei (Piper-Stimmen: Kerstin, Thorsten, Ramona) + Startzeit jeder Zeile in Sekunden */\nwindow.EPISODES.{id}.audio = "+json.dumps({"src":f"episodes/{id}.mp3","duration":t["duration"],"times":t["times"]},separators=(",",":"))+";\n"
open(f"/home/claude/studienfunk/dist/episodes/{id}-audio.js","w").write(js)
PY
ls -la $D/$id.mp3 $D/$id-audio.js
