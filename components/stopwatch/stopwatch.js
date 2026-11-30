/*
 * stopwatch.js -- progressive enhancement for .stopwatch elements.
 * Framework-agnostic, zero dependencies, zero network/storage. Counts up; start/stop/lap/reset.
 * Can resume from data-started-at (the started_at of a stopwatch Op token).
 */
(function () {
  "use strict";

  function fmt(ms) {
    var s = Math.floor(ms / 1000), cs = Math.floor((ms % 1000) / 10);
    var m = Math.floor(s / 60); s = s % 60;
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    return m + ":" + pad(s) + "." + pad(cs);
  }

  function upgrade(el) {
    var clock = el.querySelector(".stopwatch__clock");
    var laps = el.querySelector(".stopwatch__laps");
    var running = false, base = 0, start = 0, id = 0;

    var startedAt = Date.parse(el.getAttribute("data-started-at"));
    if (!isNaN(startedAt)) { base = Date.now() - startedAt; running = true; start = Date.now(); }

    function elapsed() { return base + (running ? Date.now() - start : 0); }
    function render() { if (clock) clock.textContent = fmt(elapsed()); }

    function startStop() {
      if (running) { base = elapsed(); running = false; clearInterval(id); }
      else { start = Date.now(); running = true; id = setInterval(render, 33); }
      el.setAttribute("data-state", running ? "running" : "paused");
    }
    function reset() { running = false; base = 0; clearInterval(id); if (laps) laps.innerHTML = ""; render(); el.setAttribute("data-state", "idle"); }
    function lap() {
      if (!laps) return;
      var li = document.createElement("li");
      li.className = "stopwatch__lap";
      li.textContent = fmt(elapsed());
      laps.insertBefore(li, laps.firstChild);
    }

    el.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-action]");
      if (!b) return;
      var a = b.getAttribute("data-action");
      if (a === "start-stop") startStop();
      else if (a === "reset") reset();
      else if (a === "lap") lap();
    });

    if (running) { id = setInterval(render, 33); el.setAttribute("data-state", "running"); }
    render();
  }

  function init() {
    var nodes = document.querySelectorAll(".stopwatch");
    for (var i = 0; i < nodes.length; i++) upgrade(nodes[i]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
