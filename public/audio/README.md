# Background music

Put a music file you have the rights to use here, named exactly:

```
public/audio/christmas-background.mp3
```

then rebuild (`npm run build`, or restart `npm run dev`). The build detects the
file and the site plays it after the visitor presses
"Open Your Christmas Surprise". It loops, and it can be paused and muted from the
controls at the top right.

Without this file, the site plays a synthesised music-box "Jingle Bells"
(public domain, 1857) instead, so nothing breaks.

Use only music you are licensed to use, for example your own recording, a
public-domain recording, or a track whose licence allows use on websites.
To use a different file name, set `MUSIC_SRC` in `src/config/site.ts`.
