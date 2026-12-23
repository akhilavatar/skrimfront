# Creator games on SkrimChat

Anyone on SkrimChat can make a game and put it in Discover. Games are web
(HTML5) games, like the ones on big web games sites.

## What to upload
- One **zip** file, up to 50 MB (120 MB once unzipped, 500 files at most).
- An **index.html** at the top of the zip (or inside one folder). That's the
  page your game starts from.
- Allowed files: web pages (.html), scripts (.js, .mjs, .wasm), styles
  (.css), data (.json, .txt, .xml, .csv), pictures (.png, .jpg, .gif, .webp,
  .svg, .ico), sounds (.mp3, .ogg, .wav, .m4a), video (.mp4, .webm), fonts
  (.woff, .woff2, .ttf, .otf) and 3D models (.glb, .gltf, .bin).
- Use relative paths (`img/hero.png`, not `/img/hero.png`).

## Scores
Copy `skrim-games-sdk.js` (in this app's `public/` folder) into your zip
and load it from index.html:

```html
<script src="skrim-games-sdk.js"></script>
<script>
  SkrimGames.ready();
  // ...
  SkrimGames.score(points);
  SkrimGames.gameOver(points);
  SkrimGames.onPause(() => game.pause());
  SkrimGames.onResume(() => game.resume());
</script>
```

Scores go on your game's own leaderboard. They don't earn coins, because the
game reports them itself.

## Safety
- Your game runs in a locked frame on its own web address. It can't see who
  is playing, their chats or contacts, open other pages, send forms or open
  pop-ups.
- Every game is checked before it goes public. Players can report a game,
  and a game with several reports is hidden until it's checked again.
- On the separate games domain a game can keep saves with localStorage; on a
  local Docker setup it can't (the frame has no storage there).

## Production setup (for the SkrimChat owner)
- Bucket: `CREATOR_GAMES_S3_BUCKET` (or the main bucket), files under
  `creator-games/`.
- A CloudFront distribution on its **own domain** (for example
  `games.yourdomain`) with origin path `/creator-games`, and
  `CREATOR_GAMES_PLAY_BASE_URL=https://games.yourdomain` on the server.
- Add a response headers policy on that distribution:
  `Content-Security-Policy: sandbox allow-scripts allow-same-origin allow-pointer-lock; frame-ancestors https://<your app domain>`,
  `Cross-Origin-Resource-Policy: cross-origin`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`.
