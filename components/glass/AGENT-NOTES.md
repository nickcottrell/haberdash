# Glass — notes for the next agent

You've landed in the Haberdash repo to work on the **glass / translucency**
feature. This note is the orientation. Read it and you know what to do.

## What glass is (the concept)

Translucency is handled as a **governed material**, not scattered
`backdrop-filter` calls across surfaces. There is **one control knob**:

    --glass-level   /* 0..100 */

Everything else — blur radius, fill opacity, surface tint, vibrancy, hairline
border — **derives** from that knob plus the existing theme dials (`--d1_h`
hue, `--edge-sharpness`). This is the same parametric "calc() from dials"
grammar the rest of Haberdash uses. Nothing about glass is a magic number at
the call site.

Set it globally in `:root`, or override it on any single element:

    <div class="glass">default (55)</div>
    <div class="glass glass-subtle">25</div>
    <div class="glass glass-heavy">85</div>
    <div class="glass" style="--glass-level: 40">any value 0-100</div>
    <div class="glass glass-on-dark">use over dark / vivid backdrops</div>

The whole material re-derives locally from whatever `--glass-level` resolves to
on that element.

### Guardrails (why it's "controlled", not just an effect)

- **Legibility floored** — fill opacity never drops below 0.30. No knob setting
  produces an unreadable surface.
- **Blur capped** — max 24px. Heavy glass never turns to soup.
- **Never load-bearing** — `@supports not(backdrop-filter)` and
  `prefers-reduced-transparency: reduce` both fall back to solid `--surface`.
- **Themed, not gray** — tint borrows `--d1_h`, so glass belongs to the palette.

## Where the code lives

| Concern | File |
|---|---|
| Token derivations (the knob + all derived values) | `lib/tokens.css` — section 11 "TRANSLUCENCY / GLASS" |
| Component rules (`.glass`, tiers, fallbacks) | `components/glass/glass.css` |
| Preview fragment | `components/glass/glass.html` |
| Component metadata | `components/glass/glass.meta.json` |
| Progressive-lens enhancement | `blur-stack.js` (repo root) |

## CRITICAL: how the build works

`haberdash.css` is a **generated artifact**. Do NOT hand-edit it — your changes
will be wiped on the next build. `build.py` bundles, in order:

1. `lib/tokens.css`, `lib/reset.css`, `lib/utilities.css`
2. every `components/*/<name>.css` (auto-discovered by folder)

So to change glass:

1. Edit `lib/tokens.css` (to change the derivations / the knob) **or**
   `components/glass/glass.css` (to change the component rules).
2. Run `python3 build.py` from the repo root — regenerates `haberdash.css`,
   `index.html`, and `preview/`.
3. Commit the sources **and** the rebuilt `haberdash.css` together.

To add a new component the same way: create `components/<name>/` with
`<name>.css`, `<name>.html`, `<name>.meta.json`. It auto-discovers.

## The progressive lens (`<blur-stack>`)

`blur-stack.js` is the **enhanced tier** — a custom element that RAMPS blur
across an axis (sharp at one edge, heavy at the other) for a depth-of-field /
lens look. It reads `--glass-blur` for its ceiling so the lens stays coherent
with the uniform material.

    <script src="blur-stack.js"></script>
    <div style="position:relative; overflow:hidden;">
      <blur-stack direction="to top"></blur-stack>
      <div style="position:relative; z-index:2;">content</div>
    </div>

Attributes (all optional): `direction` (to top/bottom/left/right), `layers`
(band count), `blur` (max px, defaults to `--glass-blur`).

## OPEN DECISION — resolve before/at merge

`blur-stack.js` is the **first JavaScript in this library**. The README tagline
was "Zero JavaScript." The uniform `.glass` material stays pure CSS; the JS is
strictly opt-in and only powers the lens tier. Nick needs to decide:

- **(A)** Accept the opt-in JS enhancement living here (current state), or
- **(B)** Keep the zero-JS purity claim and split `blur-stack.js` into a
  separate companion package, shipping only the pure-CSS `.glass` from Haberdash.

Don't merge without settling this.

## Adoption (once merged)

Replace hand-rolled `backdrop-filter` rules on existing surfaces with the
`.glass*` classes. Use `<blur-stack>` only where a lens/depth ramp is actually
wanted (nav fades, sheet edges, hero overlays) — not for every translucent panel.

## Status

Shipped on branch `feat/glass-translucency` (PR #2). Default branch is
`master` (not `main`).
