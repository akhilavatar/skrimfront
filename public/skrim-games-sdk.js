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
 * Two players (Couples games, or any game with "Players" set to two):
 *   SkrimGames.onStart(function (info) { ... });
 *                                  // after ready(): info.mode is "solo", "same_phone" or "online",
 *                                  // info.seat is 0 or 1 (online: 0 sent the invite, 1 accepted it)
 *   SkrimGames.mode();             // the same mode, once known (null before)
 *   SkrimGames.seat();             // the same seat, once known (null before)
 *
 *   Same phone (two people take turns on one phone):
 *   SkrimGames.passPhone("Your turn, answer about your partner");
 *                                  // SkrimChat covers your game and asks to pass the phone
 *                                  // (the text is optional, up to 80 characters)
 *   SkrimGames.onPassed(fn);       // the partner has the phone and tapped "I'm ready"
 *
 *   Online (each person on their own phone, invited from a chat):
 *   SkrimGames.sendMove({ pick: 2 });
 *                                  // sends any JSON (up to 8 KB) to your partner's phone
 *   SkrimGames.onMove(function (move, seq) { ... });
 *                                  // a move from your partner, in the order it was sent
 *   SkrimGames.onPartner(function (event) { ... });
 *                                  // "joined" (they accepted) or "left" (they left the game)
 *
 * Your game runs in a locked frame: it can't see who is playing or open
 * other pages, and it can't send forms or open pop-ups. Scores go on your
 * game's own leaderboard; they don't earn coins. Moves are passed on as
 * they are: your game decides what a move means, and should check it.
 */
(function () {
  "use strict";
  var pauseFns = [];
  var resumeFns = [];
  var startFns = [];
  var passedFns = [];
  var moveFns = [];
  var partnerFns = [];
  var startInfo = null;
  function send(message) {
    try {
      if (window.parent && window.parent !== window) window.parent.postMessage(message, "*");
    } catch (e) { /* not inside SkrimChat */ }
  }
  function whole(n) {
    return typeof n === "number" && isFinite(n) && n >= 0 ? Math.min(Math.floor(n), 1000000000) : null;
  }
  function callAll(list, a, b) {
    for (var i = 0; i < list.length; i++) { try { list[i](a, b); } catch (e) { /* keep going */ } }
  }
  window.addEventListener("message", function (event) {
    if (event.source !== window.parent) return;
    var d = event.data;
    if (!d || d.skrimGame !== 1) return;
    if (d.type === "pause") return callAll(pauseFns);
    if (d.type === "resume") return callAll(resumeFns);
    if (d.type === "passed") return callAll(passedFns);
    if (d.type === "start") {
      var mode = d.mode === "same_phone" || d.mode === "online" ? d.mode : "solo";
      var seat = d.seat === 1 ? 1 : 0;
      // The same start twice (for example after the app reconnects) isn't a new game.
      if (startInfo && startInfo.mode === mode && startInfo.seat === seat) return;
      startInfo = { mode: mode, seat: seat };
      return callAll(startFns, { mode: mode, seat: seat });
    }
    if (d.type === "move") return callAll(moveFns, d.move, typeof d.seq === "number" ? d.seq : null);
    if (d.type === "partner" && (d.event === "joined" || d.event === "left")) return callAll(partnerFns, d.event);
  });
  function add(list) {
    return function (fn) { if (typeof fn === "function") list.push(fn); };
  }
  window.SkrimGames = {
    ready: function () { send({ skrimGame: 1, type: "ready" }); },
    score: function (n) { var s = whole(n); if (s !== null) send({ skrimGame: 1, type: "score", score: s }); },
    gameOver: function (n) { var s = whole(n); send(s === null ? { skrimGame: 1, type: "gameOver" } : { skrimGame: 1, type: "gameOver", score: s }); },
    onPause: add(pauseFns),
    onResume: add(resumeFns),
    onStart: function (fn) {
      if (typeof fn !== "function") return;
      startFns.push(fn);
      if (startInfo) { try { fn({ mode: startInfo.mode, seat: startInfo.seat }); } catch (e) { /* keep going */ } }
    },
    mode: function () { return startInfo ? startInfo.mode : null; },
    seat: function () { return startInfo ? startInfo.seat : null; },
    passPhone: function (text) {
      var m = { skrimGame: 1, type: "passPhone" };
      if (typeof text === "string" && text) m.text = text.slice(0, 80);
      send(m);
    },
    onPassed: add(passedFns),
    sendMove: function (move) {
      var text;
      try { text = JSON.stringify(move === undefined ? null : move); } catch (e) { return false; }
      if (text.length > 8192) return false;
      send({ skrimGame: 1, type: "move", move: JSON.parse(text) });
      return true;
    },
    onMove: add(moveFns),
    onPartner: add(partnerFns)
  };
})();
