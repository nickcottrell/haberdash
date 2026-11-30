/*
 * calculator.js -- progressive enhancement for .calc elements.
 *
 * Framework-agnostic, zero dependencies, zero network. Builds an expression from the keypad and
 * evaluates it with a tiny recursive-descent parser -- NEVER eval()/Function(). Arithmetic only:
 * + - * / and parentheses. Integrity by construction, same as the calc Op on the node.
 */
(function () {
  "use strict";

  // a safe arithmetic evaluator -- no eval, no names, no calls. returns a number or null.
  function evaluate(src) {
    var s = src.replace(/\s+/g, ""), i = 0;
    function expr() {
      var v = term();
      while (s[i] === "+" || s[i] === "-") { var op = s[i++]; var r = term(); v = op === "+" ? v + r : v - r; }
      return v;
    }
    function term() {
      var v = factor();
      while (s[i] === "*" || s[i] === "/") { var op = s[i++]; var r = factor(); v = op === "*" ? v * r : v / r; }
      return v;
    }
    function factor() {
      if (s[i] === "(") { i++; var v = expr(); if (s[i] === ")") i++; return v; }
      if (s[i] === "-") { i++; return -factor(); }
      var start = i;
      while (i < s.length && /[0-9.]/.test(s[i])) i++;
      return parseFloat(s.slice(start, i));
    }
    try {
      var v = expr();
      return (i === s.length && isFinite(v)) ? v : null;
    } catch (e) { return null; }
  }

  function tidy(n) {
    return (Math.round(n * 1e10) / 1e10).toString();
  }

  function upgrade(el) {
    var display = el.querySelector(".calc__display");
    var buf = "";
    function render() { display.textContent = buf || "0"; }
    el.addEventListener("click", function (ev) {
      var key = ev.target.closest(".calc__key");
      if (!key) return;
      var v = key.getAttribute("data-key");
      if (v === "C") { buf = ""; }
      else if (v === "=") { var r = evaluate(buf); buf = r === null ? "" : tidy(r); }
      else { buf += v; }
      render();
    });
    render();
  }

  function init() {
    var nodes = document.querySelectorAll(".calc");
    for (var i = 0; i < nodes.length; i++) upgrade(nodes[i]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
