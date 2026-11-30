/*
 * timer.js -- progressive enhancement for .timer elements.
 *
 * Framework-agnostic, zero dependencies, zero network. It upgrades any
 *   <div class="timer" data-fires-at="<ISO>"> ... </div>
 * by counting down to data-fires-at (the `fires_at` from a timer Op token), then firing ONCE and
 * stopping. It only ever touches text content + one data-state attribute, so any CSS token system
 * styles the result. Drop it into any build; it attaches on load and asks nothing of you.
 *
 * Integrity: no fetch, no storage, no account, no re-engagement. It beeps once and leaves.
 */
(function () {
  "use strict";

  function fmt(s) {
    s = Math.max(0, Math.round(s));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    return h ? h + ":" + pad(m) + ":" + pad(sec) : m + ":" + pad(sec);
  }

  function beep() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx(), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = 880;
      o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.15, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);  // one gentle fade, then gone
      o.start();
      o.stop(ctx.currentTime + 0.6);
    } catch (e) { /* silence is fine -- nothing to phone home about */ }
  }

  function upgrade(el) {
    var firesAt = Date.parse(el.getAttribute("data-fires-at"));
    if (isNaN(firesAt)) return;
    var clock = el.querySelector(".timer__clock");
    var state = el.querySelector(".timer__state");
    var done = false, id = 0;

    function tick() {
      var remaining = (firesAt - Date.now()) / 1000;
      if (clock) clock.textContent = fmt(remaining);
      if (remaining <= 0 && !done) {
        done = true;
        el.setAttribute("data-state", "done");
        if (state) state.textContent = "done";
        beep();
        if (id) clearInterval(id);
      }
    }

    el.setAttribute("data-state", "running");
    if (state && !done) state.textContent = "running";
    id = setInterval(tick, 250);   // a touch under 1s so the last second never reads late
    tick();
  }

  function init() {
    var nodes = document.querySelectorAll(".timer[data-fires-at]");
    for (var i = 0; i < nodes.length; i++) upgrade(nodes[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
