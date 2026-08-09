# Security red-team report

**Assessment:** P5 / Haberdash / `main`  
**Mode:** report only (no product code changed)  
**Focus:** HTML sinks, dangerous URL schemes, CSS injection, and CDN stylesheet integrity  
**Date:** 2026-08-08

## Executive summary

Haberdash's shipped component layer is static HTML and CSS. It has no runtime
component API that accepts user-controlled content, URLs, or style values. That
small runtime surface makes the link/image and CSS-injection areas clean under
the threat model below.

The preview build system is not safe for untrusted component packages or
metadata. It emits repository-controlled strings directly into HTML and also
uses `innerHTML` with a value recovered from a generated `data-file` attribute.
A malicious component directory, HTML fragment, or metadata file can therefore
produce script-capable preview output. Treating all repository inputs as trusted
makes this a trust-boundary limitation; accepting third-party component inputs
turns it into stored DOM XSS.

The documented GitHub Pages stylesheet URL is mutable and the examples do not
provide Subresource Integrity (SRI). A compromise or unintended replacement at
that URL would give the delivered stylesheet the privileges of cross-origin CSS
in every consuming page.

## Scope and threat model

Reviewed tracked component templates, component CSS, metadata, the generated
bundle, documentation examples, `build.py`, and the Pages deployment workflow.
The review used static source inspection and a local rebuild; it did not test
GitHub account compromise, Pages infrastructure, browser bugs, or downstream
application code.

“Untrusted” means data from an end user, CMS, remote feed, third-party component
package, or an unreviewed contributor. Existing repository-authored example
markup is trusted. Component consumers remain responsible for safely placing
their own data into HTML: a CSS library cannot sanitize downstream templates.

## Findings matrix

| ID | Attack area | Result | Severity | Evidence / exploitability | Recommended fix |
|---|---|---|---|---|---|
| HBR-RT-01 | Untrusted data rendered as HTML / `innerHTML` | **Finding** in generated preview tooling; shipped CSS components have no runtime renderer | **High** if build inputs can be untrusted; otherwise trust-boundary hardening | `build.py` inserts metadata (`name`, `description`, `category`), component directory names, and entire component HTML fragments into generated markup without contextual escaping. It later assigns a `data-file`-derived `filePath` to `pathDisplay.innerHTML` three times. A malicious component package can persist active markup in generated preview pages. | Define component source and metadata as trusted-only until fixed. HTML-escape metadata and names for text/attribute contexts; validate component directory names against a conservative allowlist; construct the path message with `textContent`, `createElement`, and `replaceChildren`; never concatenate it into `innerHTML`. If raw example HTML is an intentional feature, isolate previews in a sandboxed iframe on a separate origin and document that component HTML is executable input. Add adversarial build tests. |
| HBR-RT-02 | `javascript:` / `data:` URL acceptance in link and image components | **Clean in scope** | — | There is no JavaScript URL setter, URL prop, image component, or URL-processing helper. Tracked component examples contain only `href="#"`; documentation has ordinary relative paths and HTTPS stylesheet references. No `javascript:` or `data:` literals were found. Native `<a>`/`img` attributes supplied by downstream consumers are outside this CSS-only library's enforcement boundary. | Keep the library free of URL interpolation. If a future renderer accepts URLs, parse against a trusted base, allowlist schemes (`https:` and narrowly justified relative/`mailto:`/`tel:` cases), reject credentials/control characters and all `javascript:` URLs, and allow `data:` only through a media-type/size policy when genuinely required. Test mixed case and encoded variants. |
| HBR-RT-03 | CSS injection / style-attribute breakout | **Clean in shipped components**; preview inputs share HBR-RT-01's HTML-generation risk | — | No component code interpolates untrusted values into `style`, `<style>`, CSS declarations, `url()`, or custom-property text. Component styles contain no `url()`, `@import`, `expression()`, `behavior`, or `-moz-binding`. Fixed inline styles and generated `<style>` blocks in preview pages contain only repository constants. Unescaped metadata can break out of its HTML context, but that is HBR-RT-01 rather than a CSS value API. | Preserve class/enum-based variants. If dynamic theming is added, validate each token by type (for example, parsed colors or bounded numeric values plus a fixed unit) and set individual properties through CSSOM; do not build a style attribute or stylesheet string. Consider a restrictive CSP as defense in depth, not as the escaping fix. |
| HBR-RT-04 | Hosted `haberdash.css` CDN delivery / SRI | **Finding** | **Medium** | README and style-guide examples load `https://nickcottrell.github.io/haberdash/haberdash.css` without `integrity`. The path is mutable across deployments, so consumers cannot both pin expected bytes and receive transparent updates. The current tracked bundle's SHA-384 is `sha384-Ag3Z1lE8cOJbpmUSi5dO5GoH/oPEWBHsRWYqkM08yAA7GHh3CK3lgqWI9B4py+Kt`, but that value becomes invalid whenever the bundle changes. | Publish immutable, versioned assets (release tag or content-hash path), generate SHA-384 during release, and show an `integrity="sha384-…" crossorigin="anonymous"` example. Retain old immutable assets. Have CI verify the documented digest against the published bytes and fail if a mutable URL is presented as pinned. Pin third-party deployment actions to full commit SHAs as additional supply-chain hardening. |

## HBR-RT-01 reproduction notes

The vulnerable pattern in the generated JavaScript is equivalent to:

```js
const filePath = button.getAttribute("data-file");
pathDisplay.innerHTML = `<strong>File path:</strong> ${filePath}`;
```

In a generated preview page, replacing a button's `data-file` value with the
following string and activating it demonstrates that the sink interprets the
value as markup rather than text:

```html
<img src=x onerror=alert(document.domain)>
```

That console-level demonstration proves the sink, but is not by itself an
end-user attack path. The relevant persistence path is an untrusted component
package: component directory names are embedded into `data-file` attributes
without attribute escaping, metadata is embedded into several HTML text
contexts without HTML escaping, and component HTML is copied verbatim. A
malicious package can consequently make `python3 build.py` emit executable
markup. Do not use the payload against systems without authorization.

## Fix detail and verification criteria

### Preview generation

1. Encode by output context, rather than applying a single generic replacement:
   HTML text, quoted attributes, and JavaScript strings have different rules.
2. Replace all three `innerHTML` assignments with DOM construction. The strong
   label and small hint can be static nodes; `filePath` must be a text node.
3. Reject component directory names outside a documented pattern such as
   `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
4. Decide explicitly whether component HTML is trusted source code. If it may be
   third-party input, render it only in a sandbox that omits
   `allow-same-origin` and `allow-scripts`, preferably from a separate origin.
5. Add fixtures containing `<`, `>`, `"`, `'`, `` ` ``, `&`, event handlers,
   closing tags, and Unicode/control characters; assert they remain inert text.

### CDN publication

A safe consumer example should use a versioned URL and the digest for those
exact immutable bytes:

```html
<link rel="stylesheet"
      href="https://cdn.example/haberdash/vX.Y.Z/haberdash.css"
      integrity="sha384-BASE64_DIGEST_FOR_VX_Y.Z"
      crossorigin="anonymous">
```

SRI protects consumers only when the asset URL, digest, and fetched bytes agree.
The current-tree digest above is audit evidence, not a durable release digest.

## Clean areas and residual risk

- **Runtime component surface:** clean. Components are markup/CSS examples and
  expose no renderer that converts application data to HTML.
- **Dangerous URL schemes:** clean in tracked component and documentation input;
  no scheme-accepting component API exists.
- **CSS value construction:** clean. No untrusted-to-CSS interpolation path or
  remote CSS import was identified.
- **Inline event handlers and executable CSS primitives:** none found in shipped
  component sources.
- **Consumer templating:** not assessed and not guaranteed safe. Copying an
  untrusted string into a Haberdash-flavored element with `innerHTML`, an unsafe
  template escape hatch, a URL attribute, or a style attribute remains a
  downstream application vulnerability.
- **Preview pages:** should not be treated as a security boundary until
  HBR-RT-01 is fixed. Raw component examples are source code, not inert data.
- **CSP:** no CSP is supplied. A static library generally cannot impose the host
  application's policy; consuming applications and the hosted showcase should
  deploy an appropriate CSP as defense in depth.

## Audit commands

```bash
rg -n -i 'innerHTML|outerHTML|insertAdjacentHTML|document\.write|setAttribute' .
rg -n -i 'javascript:|data:|href=|src=' .
rg -n -i 'style=|url\(|@import|expression\s*\(|behavior\s*:|-moz-binding' .
rg -n -i 'cdn|integrity|haberdash\.css|pages|deploy' README.md STYLEGUIDE.md index.html .github build.py hooks.sh
python3 build.py
openssl dgst -sha384 -binary haberdash.css | openssl base64 -A
```
