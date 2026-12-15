/* Soliton Power calculators: shared helpers (tabs, currency, number inputs, rendering).
   Everything runs in the browser. Nothing typed is stored or sent anywhere. */
(function () {
  'use strict';
  var C = { CUR: 'US$' };
  var byId = function (id) { return document.getElementById(id); };
  C.byId = byId;
  C.num = function (id) { var el = byId(id); if (!el) return 0; var v = parseFloat(String(el.value).replace(/−/g, '-').replace(/[^0-9.\-]/g, '')); return isFinite(v) ? v : 0; };
  C.has = function (id) { var el = byId(id); return !!(el && String(el.value).replace(/[^0-9]/g, '').length); };
  C.sel = function (id) { var el = byId(id); return el ? el.value : ''; };
  C.val = function (id) { return parseFloat(C.sel(id)) || 0; };
  C.label = function (id) { var el = byId(id); return el && el.options ? el.options[el.selectedIndex].text : ''; };
  C.clip = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  C.nice = function (n) { var a = Math.abs(n), s = a < 100000 ? 1000 : a < 1000000 ? 5000 : a < 10000000 ? 25000 : 100000; return Math.round(n / s) * s; };
  C.money = function (n) { var r = C.nice(n); return (r < 0 ? '−' : '') + C.CUR + Math.abs(r).toLocaleString('en-US'); };
  C.exact = function (n) { return (n < 0 ? '−' : '') + C.CUR + Math.round(Math.abs(n)).toLocaleString('en-US'); };
  C.pct = function (p, d) { return (Math.round(p * 100 * Math.pow(10, d || 0)) / Math.pow(10, d || 0)) + '%'; };
  C.li = function (arr) { return '<ol>' + arr.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>'; };
  C.bar = function (label, score, note) {
    var s = Math.round(C.clip(score, 0, 100));
    return '<div class="cx-bar"><div class="cx-bar-h"><span>' + label + '</span><b>' + s + '/100</b></div><div class="cx-track"><i style="width:' + s + '%"></i></div>' + (note ? '<small>' + note + '</small>' : '') + '</div>';
  };
  C.render = function (out, html) {
    var open = [].map.call(out.querySelectorAll('details'), function (d) { return d.open; });
    out.innerHTML = html;
    [].forEach.call(out.querySelectorAll('details'), function (d, i) { if (open[i]) d.open = true; });
  };
  C.warn = '<p class="vc-warn">Approximate and educational only. Not professional advice. Check the result with qualified advisers before you decide.</p>';
  // score helpers: a 1-5 answer to 0-100
  C.to100 = function (x) { return (C.clip(x, 1, 5) - 1) / 4 * 100; };
  C.wavg = function (pairs) { var s = 0, w = 0; pairs.forEach(function (p) { s += p[0] * p[1]; w += p[1]; }); return w ? s / w : 0; };

  function setCurrency(code) {
    if (code) C.CUR = code === 'CAD' ? 'C$' : 'US$';
    var c = C.CUR === 'C$' ? 'CAD' : 'USD';
    document.querySelectorAll('.vc-cur-toggle button').forEach(function (b) { var on = b.getAttribute('data-cur') === c; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    document.querySelectorAll('.vc-cur').forEach(function (s) { s.textContent = C.CUR; });
  }
  function formatInput(el) {
    var raw = String(el.value), neg = /^\s*[-−]/.test(raw), d = raw.replace(/[^0-9]/g, '');
    if (!d) { el.value = neg ? '-' : ''; return; }
    el.value = (neg ? '-' : '') + parseInt(d, 10).toLocaleString('en-US');
  }
  C.init = function (fns) {
    var root = byId('vc'); if (!root) return;
    var run = function () { try { fns.basic(); } catch (e) { console.error(e); } try { fns.advanced(); } catch (e2) { console.error(e2); } };
    document.querySelectorAll('.vc-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('.vc-tab').forEach(function (t) { var on = t === b; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); byId(t.getAttribute('aria-controls')).hidden = !on; });
        var target = byId(b.getAttribute('aria-controls'));
        // carry shared answers into the panel being opened
        document.querySelectorAll('[data-share]').forEach(function (src) {
          if (target.contains(src) || !src.value) return;
          var dst = target.querySelector('[data-share="' + src.getAttribute('data-share') + '"]');
          if (dst && (dst.tagName === 'SELECT' || !dst.value)) { dst.value = src.value; dst.dispatchEvent(new Event('change', { bubbles: true })); }
        });
        run();
      });
    });
    root.addEventListener('input', function (e) {
      if (e.target.matches('.vc-num')) { var p = e.target.selectionStart, len = e.target.value.length; formatInput(e.target); var d = e.target.value.length - len; try { e.target.setSelectionRange(p + d, p + d); } catch (_) {} }
      run();
    });
    root.addEventListener('change', run);
    document.querySelectorAll('.vc-cur-toggle button').forEach(function (b) { b.addEventListener('click', function () { setCurrency(b.getAttribute('data-cur')); run(); }); });
    if (fns.init) fns.init();
    if (location.hash === '#advanced') { var t = byId('vc-tab-adv'); if (t) t.click(); }
    setCurrency('USD'); run();
  };
  window.SPCalc = C;
})();
