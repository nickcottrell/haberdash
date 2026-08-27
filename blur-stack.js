/* ============================================================
   HABERDASH — <blur-stack> : progressive ("lens") blur
   ------------------------------------------------------------
   The enhanced tier of the translucency material. Where .glass is
   a single uniform blur, <blur-stack> RAMPS the blur across an
   axis — sharp at one edge, heavy at the other — for a depth-of-
   field / lens feel.

   Pure CSS underneath (stacked backdrop-filter layers + masks).
   The element only GENERATES the layers so no mask-tuning leaks to
   the call site. Blur ceiling defaults to the theme's --glass-blur
   token, so the lens stays coherent with the rest of the material.

   Attributes (all optional):
     direction  ramp direction: "to top" | "to bottom"
                | "to left" | "to right".              default "to top"
     layers     band count; more = smoother, costlier. default 6
     blur       max radius in px at the deep end.
                default: reads --glass-blur from the theme.

   Usage:
     <div style="position:relative; overflow:hidden;">
       <blur-stack direction="to top"></blur-stack>
       <div style="position:relative; z-index:2;">content</div>
     </div>
   ============================================================ */
class BlurStack extends HTMLElement {
  static get observedAttributes() { return ['direction', 'layers', 'blur']; }

  connectedCallback() { this.render(); }
  attributeChangedCallback() { if (this.isConnected) this.render(); }

  themeBlur() {
    // Fall back to the Haberdash glass token so the lens matches the material.
    var v = getComputedStyle(this).getPropertyValue('--glass-blur').trim();
    var n = parseFloat(v);
    return isNaN(n) ? 16 : n;
  }

  render() {
    var direction = this.getAttribute('direction') || 'to top';
    var count = Math.max(1, parseInt(this.getAttribute('layers'), 10) || 6);
    var maxBlur = parseFloat(this.getAttribute('blur'));
    if (isNaN(maxBlur)) maxBlur = this.themeBlur();

    this.style.position = 'absolute';
    this.style.inset = '0';
    this.style.zIndex = '1';
    this.style.pointerEvents = 'none';

    var band = 100 / count;   // each band's share of the axis, in %
    var parts = [];
    for (var i = 0; i < count; i++) {
      // squared ramp reads more like real depth-of-field than linear
      var b = (maxBlur * Math.pow((i + 1) / count, 2)).toFixed(2);

      var start = (band * i).toFixed(2);
      var mid = (band * (i + 0.5)).toFixed(2);
      var end = (band * (i + 1)).toFixed(2);

      // feathered band: transparent -> opaque -> transparent, so layers blend
      var mask = 'linear-gradient(' + direction + ', ' +
        'transparent ' + start + '%, ' +
        'black ' + mid + '%, ' +
        'transparent ' + end + '%)';

      var layer = document.createElement('div');
      layer.style.position = 'absolute';
      layer.style.inset = '0';
      layer.style.backdropFilter = 'blur(' + b + 'px)';
      layer.style.webkitBackdropFilter = 'blur(' + b + 'px)';
      layer.style.maskImage = mask;
      layer.style.webkitMaskImage = mask;
      parts.push(layer);
    }

    this.replaceChildren.apply(this, parts);
  }
}
customElements.define('blur-stack', BlurStack);
