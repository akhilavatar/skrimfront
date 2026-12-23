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
- Add a **cover.png** or **cover.jpg** at the top of the zip (next to
  index.html) for your game's picture in Discover. A wide picture works best
  (about 640×360). Without one, your game gets a coloured card for its kind.
- Put **every** file your game uses inside the zip, game libraries included
  (for example a copy of Phaser or three.js). Games can't load scripts,
  pictures, sounds or data from other sites.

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

## Checks and reports
- Every upload is checked automatically. Adult words in the game's name or
  description, or a picture that looks like nudity or sexual content, stop
  the upload. A clean game goes live straight away. Anything the check
  can't judge on its own waits for a reviewer: adult words inside the
  game's files, swimsuit-type pictures, GIF, WebP or SVG pictures, video,
  3D models, or more than 300 pictures.
- Players can report a game. A report counts only from someone who played
  the game and whose account is at least 7 days old. A game is removed
  (deleted, with no appeal) at 10 counted reports that are also at least 5%
  of its players, or at 5 counted reports for sexual content. The creator
  is told why.
- A creator with 3 removed games can't add games for 30 days.

## Safety
- Your game runs in a locked frame on its own web address. It can't see who
  is playing, their chats or contacts, open other pages, send forms, open
  pop-ups or load anything from other sites.
- On the separate games domain a game can keep saves with localStorage; on a
  local Docker setup it can't (the frame has no storage there).

## Production setup (for the SkrimChat owner)
- Bucket: `CREATOR_GAMES_S3_BUCKET` (or the main bucket), files under
  `creator-games/`.
- A CloudFront distribution on its **own domain** (for example
  `games.yourdomain`) with origin path `/creator-games`, and
  `CREATOR_GAMES_PLAY_BASE_URL=https://games.yourdomain` on the server.
- Add a response headers policy on that distribution:
  `Content-Security-Policy: sandbox allow-scripts allow-same-origin allow-pointer-lock; default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors https://<your app domain>`
  (games may only use their own files, so the automatic check sees everything),
  `Cross-Origin-Resource-Policy: cross-origin`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`.
