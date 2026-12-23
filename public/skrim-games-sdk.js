/*
 * Skrim games script (creator games on SkrimChat).
 *
 * Put this file in your game's zip, next to index.html, and load it:
 *   <script src="skrim-games-sdk.js"></script>
 *
 * Then, in your game:
 *   SkrimGames.ready();            // when the game has loaded
 *   SkrimGames.score(120);         // whenever the score changes (whole number, 0 or more)
 *   SkrimGames.gameOver(120);      // when a round ends (the score is optional)
 *   SkrimGames.onPause(fn);        // SkrimChat went to the background: pause your game
 *   SkrimGames.onResume(fn);       // SkrimChat is back
 *
 * Your game runs in a locked frame: it can't see who is playing or open
 * other pages, and it can't send forms or open pop-ups. Scores go on your
 * game's own leaderboard; they don't earn coins.
 */
(function () {
  "use strict";
  var pauseFns = [];
  var resumeFns = [];
  function send(message) {
    try {
      if (window.parent && window.parent !== window) window.parent.postMessage(message, "*");
    } catch (e) { /* not inside SkrimChat */ }
  }
  function whole(n) {
    return typeof n === "number" && isFinite(n) && n >= 0 ? Math.min(Math.floor(n), 1000000000) : null;
  }
  window.addEventListener("message", function (event) {
    if (event.source !== window.parent) return;
    var d = event.data;
    if (!d || d.skrimGame !== 1) return;
    var list = d.type === "pause" ? pauseFns : d.type === "resume" ? resumeFns : null;
    if (!list) return;
    for (var i = 0; i < list.length; i++) { try { list[i](); } catch (e) { /* keep going */ } }
  });
  window.SkrimGames = {
    ready: function () { send({ skrimGame: 1, type: "ready" }); },
    score: function (n) { var s = whole(n); if (s !== null) send({ skrimGame: 1, type: "score", score: s }); },
    gameOver: function (n) { var s = whole(n); send(s === null ? { skrimGame: 1, type: "gameOver" } : { skrimGame: 1, type: "gameOver", score: s }); },
    onPause: function (fn) { if (typeof fn === "function") pauseFns.push(fn); },
    onResume: function (fn) { if (typeof fn === "function") resumeFns.push(fn); }
  };
})();
