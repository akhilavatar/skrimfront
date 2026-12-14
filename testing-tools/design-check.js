// SkrimChat design check - TESTING TOOL, not app code (never imported by the app).
// run_testing.ps1 injects it into every page with Playwright MCP's --init-script.
// It only defines window.__skrimDesignCheck; it changes nothing on the page.
//
// Use from the Playwright tool browser_evaluate:
//   () => window.__skrimDesignCheck()
//   () => window.__skrimDesignCheck({ root: '[role=dialog]', max: 8 })   // only inside an open sheet
// If it is undefined (e.g. a browser context made by hand), Read this file and
// run its whole text once with browser_evaluate, then call it.
//
// Returns a SHORT JSON summary (counts + the worst examples) measured from the
// real layout and computed styles of what is on screen now:
//   smallTap   - tap targets under 44x44 px (tinyTap = under 24 px)
//   noLabel    - buttons/links/inputs with no accessible name (icon-only, no aria-label)
//   crowded    - tap targets less than 8 px apart from another one
//   blocked    - tap targets covered by another element at their centre (can't be tapped)
//   cutOff     - text clipped by overflow without an ellipsis (or running off screen)
//   ellipsis   - text shortened with "..." (fine for long names, bad for buttons/labels)
//   lowContrast- text below WCAG AA contrast (4.5:1, or 3:1 for large text) against its real background
//   smallText  - text under 12 px
//   pageOverflowX - the page scrolls sideways
//   iconSizes / iconStrokes - how many svg icons of each size / stroke width (spot mixed styles)
//   offPalette - most used accent colours that are not the neon palette or greys
(function () {
  if (typeof window === 'undefined' || window.__skrimDesignCheck) return;

  var INTERACTIVE = 'button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],' +
    '[role=switch],[role=checkbox],[role=radio],[role=menuitem],[role=option],[tabindex]:not([tabindex="-1"])';
  var PALETTE = [[176, 38, 255], [0, 240, 255], [10, 10, 10]];

  function rectOf(el) { return el.getBoundingClientRect(); }
  function shown(el) {
    var r = rectOf(el);
    if (r.width < 1 || r.height < 1) return false;
    if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return false;
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      var cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
    }
    return true;
  }
  function clip(s, n) { s = (s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function accName(el) {
    var v = el.getAttribute('aria-label');
    if (v && v.trim()) return v.trim();
    var lb = el.getAttribute('aria-labelledby');
    if (lb) { var t = lb.split(/\s+/).map(function (id) { var x = document.getElementById(id); return x ? x.textContent : ''; }).join(' ').trim(); if (t) return t; }
    if (el.id) { var lab = document.querySelector('label[for="' + CSS.escape(el.id) + '"]'); if (lab && lab.textContent.trim()) return lab.textContent.trim(); }
    if (el.closest('label') && el.closest('label').textContent.trim()) return el.closest('label').textContent.trim();
    var txt = (el.innerText || '').trim(); if (txt) return txt;
    var img = el.querySelector('img[alt]'); if (img && img.alt.trim()) return img.alt.trim();
    var st = el.querySelector('svg title'); if (st && st.textContent.trim()) return st.textContent.trim();
    v = el.getAttribute('title') || el.getAttribute('placeholder') || el.getAttribute('alt') || el.value;
    return (v && String(v).trim()) || '';
  }
  function desc(el) {
    var r = rectOf(el), tag = el.tagName.toLowerCase(), role = el.getAttribute('role');
    var nm = clip(accName(el), 28), icon = el.querySelector('svg') && !(el.innerText || '').trim() ? ' [icon]' : '';
    var cls = el.getAttribute('class'); cls = cls ? cls.split(/\s+/).slice(0, 2).join('.') : '';
    return tag + (role ? '[' + role + ']' : '') + (nm ? ' "' + nm + '"' : ' (no name)') + icon + ' ' +
      Math.round(r.width) + 'x' + Math.round(r.height) + ' @' + Math.round(r.left) + ',' + Math.round(r.top) + (cls && !nm ? ' .' + cls : '');
  }
  function parseColor(c) {
    var m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null;
    var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  function lum(c) {
    function ch(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
  }
  function blend(top, under) { var a = top[3]; return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1]; }
  // Real background behind an element: composite semi-transparent layers up to the first opaque one.
  // Returns null when a gradient/image sits behind the text (can't be measured reliably).
  function backgroundOf(el) {
    var layers = [];
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      var cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      var bc = parseColor(cs.backgroundColor);
      if (bc && bc[3] > 0) { layers.push(bc); if (bc[3] >= 1) break; }
    }
    var base = [10, 10, 10, 1];                       // app's dark background (#0A0A0A) when nothing is opaque
    if (layers.length && layers[layers.length - 1][3] >= 1) base = layers.pop();
    for (var i = layers.length - 1; i >= 0; i--) base = blend(layers[i], base);
    return base;
  }
  function opacityChain(el) { var o = 1; for (var e = el; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; }
  function hasOwnText(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.textContent.trim()) return true;
    return false;
  }
  function near(c, p) { return Math.abs(c[0] - p[0]) + Math.abs(c[1] - p[1]) + Math.abs(c[2] - p[2]) < 60; }
  function isGrey(c) { return Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) < 24; }

  window.__skrimDesignCheck = function (opts) {
    opts = opts || {};
    var max = opts.max || 10, minTap = opts.minTap || 44;
    var root = opts.root ? document.querySelector(opts.root) : document.body;
    if (!root) return { error: 'root not found: ' + opts.root };
    var out = { url: location.pathname + location.search, viewport: innerWidth + 'x' + innerHeight, counts: {}, issues: {} };
    function add(kind, text) {
      out.counts[kind] = (out.counts[kind] || 0) + 1;
      var list = out.issues[kind] || (out.issues[kind] = []);
      if (list.length < max) list.push(text);
    }

    // ---- tap targets
    var all = Array.prototype.slice.call(root.querySelectorAll(INTERACTIVE));
    // clickable non-semantic elements (div/span with cursor:pointer and no interactive parent)
    Array.prototype.forEach.call(root.querySelectorAll('div,span,li,img,svg'), function (el) {
      if (getComputedStyle(el).cursor === 'pointer' && !el.closest(INTERACTIVE) && !(el.parentElement && getComputedStyle(el.parentElement).cursor === 'pointer')) {
        all.push(el); add('clickableNotButton', desc(el));
      }
    });
    // An element under an open pop-up/sheet (a fixed layer covering most of the screen) is not judged at all.
    function overlayOf(hit) {
      for (var e = hit; e && e.nodeType === 1; e = e.parentElement) {
        var cs = getComputedStyle(e), r = rectOf(e);
        if ((cs.position === 'fixed' || e.getAttribute('aria-modal') === 'true') && r.width * r.height > 0.5 * innerWidth * innerHeight) return e;
      }
      return null;
    }
    var taps = [];
    all.forEach(function (el) {
      if (!shown(el) || (el.tagName === 'INPUT' && /^(checkbox|radio)$/.test(el.type) && el.closest('label'))) return;
      var r = rectOf(el), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      if (cx > 0 && cy > 0 && cx < innerWidth && cy < innerHeight) {
        var hit = document.elementFromPoint(cx, cy);
        if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) {
          var ov = overlayOf(hit);
          if (ov && !ov.contains(el)) { out.counts.behindPopup = (out.counts.behindPopup || 0) + 1; return; }
          add('blocked', desc(el) + ' covered by ' + desc(hit));
        }
      }
      taps.push(el);
    });
    out.counts.tapTargets = taps.length;
    taps.forEach(function (el) {
      var r = rectOf(el);
      if (r.width < 24 || r.height < 24) add('tinyTap', desc(el));
      else if (r.width < minTap || r.height < minTap) add('smallTap', desc(el));
      if (!accName(el)) add('noLabel', desc(el));
    });
    for (var i = 0; i < taps.length; i++) {
      var a = rectOf(taps[i]);
      for (var j = i + 1; j < taps.length; j++) {
        if (taps[i].contains(taps[j]) || taps[j].contains(taps[i])) continue;
        var b = rectOf(taps[j]);
        var gapX = Math.max(b.left - a.right, a.left - b.right), gapY = Math.max(b.top - a.bottom, a.top - b.bottom);
        var gap = Math.max(gapX, gapY);
        if (gap < 0 && gapX < -2 && gapY < -2) add('overlap', desc(taps[i]) + ' overlaps ' + desc(taps[j]));
        else if (gap >= 0 && gap < 8 && (a.width < minTap || a.height < minTap || b.width < minTap || b.height < minTap))
          add('crowded', desc(taps[i]) + ' ' + Math.round(gap) + 'px from ' + desc(taps[j]));
      }
    }

    // ---- text: cut off, ellipsis, contrast, size
    var worst = [];
    Array.prototype.forEach.call(root.querySelectorAll('*'), function (el) {
      if (!hasOwnText(el) || !shown(el)) return;
      var cs = getComputedStyle(el), r = rectOf(el), txt = clip(el.textContent, 30);
      var hx = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1), hy = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1);
      var top = document.elementFromPoint(hx, hy);
      if (top && top !== el && !el.contains(top) && !top.contains(el)) { var ov2 = overlayOf(top); if (ov2 && !ov2.contains(el)) return; }
      var fs = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight, 10) >= 700;
      if (fs < 12) add('smallText', '"' + txt + '" ' + fs + 'px');
      if (r.right > innerWidth + 1 || r.left < -1) add('cutOff', '"' + txt + '" runs off screen (x ' + Math.round(r.left) + '-' + Math.round(r.right) + ')');
      var clipsX = el.scrollWidth > el.clientWidth + 1 && /hidden|clip/.test(cs.overflowX);
      var clipsY = el.scrollHeight > el.clientHeight + 2 && /hidden|clip/.test(cs.overflowY) && cs.webkitLineClamp === 'none' && el.clientHeight > 0;
      if (clipsX && cs.textOverflow === 'ellipsis') add('ellipsis', '"' + txt + '" ' + Math.round(r.width) + 'px wide' + (el.closest(INTERACTIVE) ? ' (inside a button/link)' : ''));
      else if (clipsX || clipsY) add('cutOff', '"' + txt + '" clipped ' + (clipsX ? 'sideways' : 'at the bottom') + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
      var fg = parseColor(cs.color); if (!fg) return;
      var bg = backgroundOf(el); if (!bg) { out.counts.contrastUnknown = (out.counts.contrastUnknown || 0) + 1; return; }
      fg = blend([fg[0], fg[1], fg[2], fg[3] * opacityChain(el)], bg);
      var l1 = lum(fg), l2 = lum(bg), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      var need = (fs >= 24 || (bold && fs >= 18.66)) ? 3 : 4.5;
      if (ratio < need) {
        out.counts.lowContrast = (out.counts.lowContrast || 0) + 1;
        worst.push({ r: ratio, t: '"' + txt + '" ' + ratio.toFixed(1) + ':1 (needs ' + need + ') ' + cs.color + ' on rgb(' + bg.slice(0, 3).map(Math.round).join(',') + ') ' + fs + 'px' });
      }
    });
    if (worst.length) out.issues.lowContrast = worst.sort(function (x, y) { return x.r - y.r; }).slice(0, max).map(function (w) { return w.t; });
    if (document.documentElement.scrollWidth > innerWidth + 1) out.counts.pageOverflowX = document.documentElement.scrollWidth - innerWidth;

    // ---- icons (svg): size + stroke mix
    var sizes = {}, strokes = {}, colours = {};
    Array.prototype.forEach.call(root.querySelectorAll('svg'), function (s) {
      if (!shown(s) || (s.parentElement && s.parentElement.closest('svg'))) return;
      var r = rectOf(s); if (r.width > 64 || r.height > 64) return;   // illustrations, not icons
      var k = Math.round(r.width) + 'x' + Math.round(r.height); sizes[k] = (sizes[k] || 0) + 1;
      var sw = s.getAttribute('stroke-width') || getComputedStyle(s).strokeWidth || '-'; sw = String(sw).replace('px', ''); strokes[sw] = (strokes[sw] || 0) + 1;
      if (r.width < 14 || r.height < 14) add('tinyIcon', desc(s.closest(INTERACTIVE) || s));
    });
    out.iconSizes = sizes; out.iconStrokes = strokes;

    // ---- accent colours that are not the neon palette (buttons, links, icons)
    Array.prototype.forEach.call(root.querySelectorAll('button,a,[role=button],svg'), function (el) {
      if (!shown(el)) return;
      var cs = getComputedStyle(el);
      [cs.color, cs.backgroundColor, cs.borderTopColor, el.tagName === 'svg' ? cs.stroke : ''].forEach(function (c) {
        var p = parseColor(c); if (!p || p[3] < 0.5 || isGrey(p)) return;
        if (PALETTE.some(function (q) { return near(p, q); })) return;
        var k = 'rgb(' + p.slice(0, 3).map(Math.round).join(',') + ')'; colours[k] = (colours[k] || 0) + 1;
      });
    });
    var off = Object.keys(colours).sort(function (x, y) { return colours[y] - colours[x]; }).slice(0, 6);
    if (off.length) out.offPalette = off.map(function (k) { return k + ' x' + colours[k]; });
    return out;
  };
})();
