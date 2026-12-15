/* Soliton Power business valuation calculator.
   Runs entirely in the browser: nothing typed here is stored or sent anywhere.
   Data: BizBuySell Insight Report (full-year 2025 tables), DealStats Value Index (Q4 2025 / Q1 2026),
   Axial (2026) and GF Data for size, Damodaran NYU Stern EV/EBITDA by industry (January 2026). */
(function () {
  'use strict';

  // sde: average sale price / cash flow (SDE) multiple, BizBuySell 2025, averaged over the listed sub-industries
  // rev: average sale price / revenue multiple, same source
  // dam: Damodaran public-company EV/EBITDA (positive-EBITDA firms, Jan 2026) for the closest public industry
  var SECTORS = [
    { id: 'restaurant', name: 'Restaurants, cafés and bars', sde: 2.4, rev: 0.45, dam: 17.49, damName: 'Restaurant/Dining', eg: 'restaurants 2.26x, bars and pubs 2.86x, cafés 2.28x, bakeries 2.68x' },
    { id: 'retail', name: 'Retail stores', sde: 2.7, rev: 0.55, dam: 11.47, damName: 'Retail (Special Lines)', eg: 'clothing 2.22x, convenience 2.82x, grocery 3.38x, liquor 3.41x, furniture 2.96x' },
    { id: 'construction', name: 'Construction and trades (HVAC, plumbing, electrical)', sde: 2.8, rev: 0.65, dam: 17.18, damName: 'Engineering/Construction', eg: 'electrical and mechanical 2.94x, HVAC 2.80x, plumbing 2.62x, heavy construction 2.98x' },
    { id: 'manufacturing', name: 'Manufacturing', sde: 3.2, rev: 0.75, dam: 16.22, damName: 'Machinery', eg: 'machine shops 3.72x, metal products 3.70x, industrial machinery 4.20x, food products 2.86x' },
    { id: 'wholesale', name: 'Wholesale and distribution', sde: 2.95, rev: 0.6, dam: 13.71, damName: 'Retail (Distributors)', eg: 'durable goods 3.11x, non-durable goods 2.90x' },
    { id: 'professional', name: 'Professional services (accounting, legal, engineering)', sde: 2.4, rev: 0.85, dam: 14.26, damName: 'Business & Consumer Services', eg: 'accounting and tax 2.33x, law firms 1.87x, architecture and engineering 2.82x' },
    { id: 'business', name: 'Business services (cleaning, staffing, security)', sde: 2.6, rev: 0.8, dam: 14.26, damName: 'Business & Consumer Services', eg: 'cleaning 2.30x, staffing 2.43x, security 2.92x, property management 2.72x' },
    { id: 'tech', name: 'IT services, software and online businesses', sde: 3.1, rev: 1.2, dam: 14.10, damName: 'Computer Services', eg: 'IT and software services 2.99x, software and apps 3.41x, e-commerce 3.33x' },
    { id: 'health', name: 'Health care and dental', sde: 2.95, rev: 0.8, dam: 11.17, damName: 'Healthcare Support Services', eg: 'dental practices 3.28x, medical practices 2.58x, home health care 2.84x' },
    { id: 'personal', name: 'Fitness, beauty and personal care', sde: 2.2, rev: 0.6, dam: 14.26, damName: 'Business & Consumer Services', eg: 'gyms 2.44x, studios 2.19x, hair salons 2.18x, spas 2.12x' },
    { id: 'education', name: 'Education and child care', sde: 3.0, rev: 0.9, dam: 9.26, damName: 'Education', eg: 'day care 3.40x, preschools 3.22x, schools 2.98x' },
    { id: 'transport', name: 'Transportation, trucking and storage', sde: 3.0, rev: 0.75, dam: 10.41, damName: 'Trucking', eg: 'trucking 3.11x, moving 2.86x, storage 4.60x' },
    { id: 'auto', name: 'Automotive services', sde: 3.0, rev: 0.7, dam: 14.79, damName: 'Retail (Automotive)', eg: 'auto repair 2.70x, car washes 4.73x, gas stations 3.70x' },
    { id: 'travel', name: 'Travel, hospitality and recreation', sde: 2.4, rev: 0.7, dam: 10.39, damName: 'Recreation', eg: 'travel agencies 1.94x, hotels 4.02x, recreation 2.48x' },
    { id: 'finance', name: 'Financial services and insurance agencies', sde: 2.7, rev: 1.4, dam: null, damName: 'Financial services (public multiples not meaningful)', eg: 'accounting 2.33x, insurance agencies 2.68x, other financial 3.41x' },
    { id: 'marketing', name: 'Marketing, media and design', sde: 2.5, rev: 0.9, dam: 12.00, damName: 'Advertising', eg: 'graphic and web design 2.45x, media 2.45x, production 2.75x' },
    { id: 'other', name: 'Other or not sure', sde: 2.7, rev: 0.7, dam: 19.73, damName: 'Total US market', eg: 'average across all US small-business sales' }
  ];
  var MARKET_SDE = 2.7;          // BizBuySell average cash flow multiple (Q2 2026)
  var SMALL_LIMIT = 750000;      // above this owner earnings, buyers usually price on EBITDA
  // EBITDA size curve: DealStats private median ~3.5x; Axial median 4.3x at ~$2.3M EBITDA; GF Data ~6x below $25M EV rising toward ~10x
  var TIERS = [[500000, 3.5], [2300000, 4.3], [5000000, 5.5], [10000000, 7.0], [25000000, 8.5]];

  var byId = function (id) { return document.getElementById(id); };
  function sector(id) { for (var i = 0; i < SECTORS.length; i++) if (SECTORS[i].id === id) return SECTORS[i]; return SECTORS[SECTORS.length - 1]; }
  function num(id) { var el = byId(id); if (!el) return 0; var v = parseFloat(String(el.value).replace(/\u2212/g, '-').replace(/[^0-9.\-]/g, '')); return isFinite(v) ? v : 0; }
  function has(id) { var el = byId(id); return !!(el && String(el.value).replace(/[^0-9]/g, '').length); }
  function sel(id) { var el = byId(id); return el ? el.value : ''; }
  function adjOf(id) { var el = byId(id); if (!el) return 0; var o = el.options[el.selectedIndex]; return o ? parseFloat(o.getAttribute('data-adj') || '0') : 0; }
  function clip(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function nice(n) {
    var a = Math.abs(n), step = a < 100000 ? 1000 : a < 1000000 ? 5000 : a < 10000000 ? 25000 : 100000;
    return Math.round(n / step) * step;
  }
  var CUR = 'US$';
  function money(n) { var r = nice(n); return (r < 0 ? '−' : '') + CUR + Math.abs(r).toLocaleString('en-US'); }
  function exact(n) { return (n < 0 ? '−' : '') + CUR + Math.round(Math.abs(n)).toLocaleString('en-US'); }
  function x(m) { return (Math.round(m * 100) / 100).toFixed(2) + 'x'; }
  function pct(p) { return (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(Math.round(p * 100)) + '%'; }

  function tier(e) {
    if (e <= TIERS[0][0]) return TIERS[0][1];
    for (var i = 1; i < TIERS.length; i++) {
      if (e <= TIERS[i][0]) {
        var a = TIERS[i - 1], b = TIERS[i];
        var t = (Math.log(e) - Math.log(a[0])) / (Math.log(b[0]) - Math.log(a[0]));
        return a[1] + t * (b[1] - a[1]);
      }
    }
    return 9.0;
  }

  // The main (market) method, shared by both versions
  function market(sec, sde, ebitda, adj) {
    var lines = [];
    if (sde <= SMALL_LIMIT || ebitda <= 0) {
      var m = sec.sde * (1 + adj);
      lines.push('Your business is in the size range where buyers usually pay a multiple of owner earnings (SDE).');
      lines.push('Typical multiple for ' + sec.name.toLowerCase() + ': ' + x(sec.sde) + ' (BizBuySell 2025 closed sales: ' + sec.eg + ').');
      if (adj) lines.push('Adjusted for the quality of your business: ' + x(sec.sde) + ' × (1 ' + (adj >= 0 ? '+ ' : '− ') + Math.abs(Math.round(adj * 100)) + '%) = ' + x(m) + '.');
      lines.push('Value = ' + exact(sde) + ' × ' + x(m) + ' = ' + exact(sde * m) + '.');
      lines.push('Range: 20% below to 20% above, because real sales in the same industry vary by about that much from the average.');
      return { mid: sde * m, low: sde * m * 0.8, high: sde * m * 1.2, m: m, basis: 'SDE', base: sde, lines: lines };
    }
    var t = tier(ebitda), f = clip(sec.sde / MARKET_SDE, 0.8, 1.25), m2 = t * f * (1 + adj);
    lines.push('Your business is large enough that buyers usually pay a multiple of EBITDA (profit after paying a manager to replace the owner).');
    lines.push('Size multiple for EBITDA of ' + exact(ebitda) + ': ' + x(t) + ' (DealStats private-company median about 3.5x; Axial median 4.3x at about $2.3M EBITDA; GF Data about 6x and up for larger deals).');
    lines.push('Industry factor: ' + x(sec.sde) + ' ÷ ' + x(MARKET_SDE) + ' market average = ' + f.toFixed(2) + ' (kept between 0.80 and 1.25).');
    if (adj) lines.push('Quality adjustment: ' + pct(adj) + '.');
    lines.push('Multiple = ' + x(t) + ' × ' + f.toFixed(2) + (adj ? ' × (1 ' + (adj >= 0 ? '+ ' : '− ') + Math.abs(Math.round(adj * 100)) + '%)' : '') + ' = ' + x(m2) + '.');
    lines.push('Value = ' + exact(ebitda) + ' × ' + x(m2) + ' = ' + exact(ebitda * m2) + '.');
    lines.push('Range: 20% below to 25% above, in line with the middle half of Axial deals (3.2x to 5.7x around a 4.3x median).');
    return { mid: ebitda * m2, low: ebitda * m2 * 0.8, high: ebitda * m2 * 1.25, m: m2, basis: 'EBITDA', base: ebitda, lines: lines };
  }

  function revenueCheck(sec, rev) {
    return { mid: rev * sec.rev, low: rev * sec.rev * 0.75, high: rev * sec.rev * 1.25,
      line: exact(rev) + ' × ' + x(sec.rev) + ' (typical price-to-revenue for ' + sec.name.toLowerCase() + ', BizBuySell 2025) = ' + exact(rev * sec.rev) + '.' };
  }

  function render(out, html) {
    var d = out.querySelector('.vc-how'), open = !!(d && d.open);
    out.innerHTML = html;
    if (open) { var n = out.querySelector('.vc-how'); if (n) n.open = true; }
  }
  function incomeNote(mid, inc, basis) {
    var r = inc / mid, ctx = basis === 'SDE' ? ' For an owner-run business this check assumes a paid manager replaces you, so it is usually lower than what an owner-operator buyer would pay.' : '';
    if (r > 0.7 && r < 1.4) return ' The income check broadly agrees.' + ctx;
    if (r <= 0.7) return ' The income check is lower.' + ctx + (basis === 'SDE' ? '' : ' Investors who buy for cash returns may offer toward the low end.');
    return ' The income check is higher, which can happen with low equipment needs or a low-risk profile.';
  }
  function li(arr) { return '<ol>' + arr.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>'; }
  function compare(a, b) {
    var r = b / a;
    if (!isFinite(r) || a <= 0) return '';
    if (r > 0.7 && r < 1.4) return 'The revenue check broadly agrees, which makes the range more believable.';
    if (r <= 0.7) return 'The revenue check is well below. Your profit margin is high for the industry: buyers will want proof that it can last.';
    return 'The revenue check is well above. Your profit margin is low for the industry, so buyers will usually pay closer to the earnings-based figure.';
  }

  /* ---------------- Basic ---------------- */
  function basic() {
    var out = byId('b-result');
    var sec = sector(sel('b-sector'));
    if (!has('b-rev') || !(has('b-profit') || has('b-pay'))) { out.hidden = true; return; }
    out.hidden = false;
    var rev = num('b-rev'), profit = num('b-profit'), pay = num('b-pay');
    var sde = profit + pay, mgr = 120000;
    var rc = revenueCheck(sec, rev);
    var html;
    if (sde <= 0) {
      html = '<p class="vc-kicker">Estimated range</p><p class="vc-big">' + money(rc.low * 0.5) + ' – ' + money(rc.high * 0.5) + '</p>' +
        '<p class="vc-note">Your business is not making a profit once the owner is paid, so earnings-based methods do not work. We show half of the typical revenue-based value, because buyers usually pay much less for loss-making businesses, often closer to the value of the equipment and stock. Talk to a professional.</p>';
    } else {
      var mk = market(sec, sde, sde - mgr, 0);
      html = '<p class="vc-kicker">Estimated range</p><p class="vc-big">' + money(mk.low) + ' – ' + money(mk.high) + '</p>' +
        '<p class="vc-mid">Midpoint about <b>' + money(mk.mid) + '</b> · ' + (mk.basis === 'SDE' ? 'owner earnings' : 'EBITDA') + ' of ' + exact(mk.base) + ' × ' + x(mk.m) + '</p>' +
        '<div class="vc-check"><b>Revenue sense check:</b> ' + money(rc.low) + ' – ' + money(rc.high) + '. ' + compare(mk.mid, rc.mid) + '</div>' +
        '<details class="vc-how"><summary>Show the calculation</summary>' + li([
          'Owner earnings (SDE) = profit before tax ' + exact(profit) + ' + owner pay ' + exact(pay) + ' = ' + exact(sde) + '.'
        ].concat(mk.basis === 'EBITDA' ? ['EBITDA = SDE ' + exact(sde) + ' − ' + exact(mgr) + ' for a manager to replace the owner = ' + exact(sde - mgr) + '.'] : []).concat(mk.lines).concat(['Revenue sense check: ' + rc.line])) +
        '<p class="vc-src">Sources: <a href="#src-bbs">BizBuySell</a>, <a href="#src-ds">DealStats</a>, <a href="#src-dam">Damodaran</a>. The basic version does not adjust for growth, customers or risk. Try the advanced version for that.</p></details>';
    }
    html += '<p class="vc-warn">Approximate only. Not a valuation. Confirm with a certified professional.</p>';
    render(out, html);
  }

  /* ---------------- Advanced ---------------- */
  function advanced() {
    var out = byId('a-result');
    var sec = sector(sel('a-sector'));
    if (!has('a-rev') || !(has('a-profit') || has('a-pay'))) { out.hidden = true; return; }
    out.hidden = false;
    var rev = num('a-rev'), profit = num('a-profit'), pay = num('a-pay'), intr = num('a-int'), da = num('a-da'), one = num('a-oneoff');
    var owners = parseInt(sel('a-owners'), 10) || 0, mgr = has('a-mgr') ? num('a-mgr') : 120000;
    var sde = profit + pay + intr + da + one;
    var repl = owners * mgr, ebitda = sde - repl;
    var parts = [['Revenue trend', adjOf('a-growth')], ['Years in business', adjOf('a-years')], ['Repeat or contract revenue', adjOf('a-recur')],
      ['Largest customer', adjOf('a-cust')], ['Reliance on the owner', adjOf('a-owner')], ['Quality of records', adjOf('a-records')]];
    var raw = parts.reduce(function (s, p) { return s + p[1]; }, 0), adj = clip(raw, -0.35, 0.35);
    var rc = revenueCheck(sec, rev);
    var cash = num('a-cash'), debt = num('a-debt'), assets = num('a-assets'), capex = has('a-capex') ? num('a-capex') : da;
    var tax = parseFloat(sel('a-tax')) || 0.25, r = parseFloat(sel('a-risk')) || 0.25, g = 0.03;

    var adjLines = parts.map(function (p) { return p[0] + ': ' + pct(p[1]); });
    var html = '';
    if (sde <= 0) {
      html = '<p class="vc-kicker">Estimated business value</p><p class="vc-big">' + money(Math.max(assets, rc.low * 0.5)) + ' – ' + money(Math.max(assets, rc.high * 0.5)) + '</p>' +
        '<p class="vc-note">After adding back owner pay and one-off costs, the business is not profitable, so earnings methods do not apply. The range is the higher of your equipment and stock value and half the typical revenue value. A professional can tell you whether a buyer would see value beyond the assets.</p>';
      out.innerHTML = html + '<p class="vc-warn">Approximate only. Not a valuation. Confirm with a certified professional.</p>';
      return;
    }
    var mk = market(sec, sde, ebitda, adj);
    var low = mk.low, high = mk.high, mid = mk.mid, floorNote = '';
    if (assets > low) { floorNote = 'Your equipment and stock (' + money(assets) + ') are worth more than the low end, so we raised the low end to that figure: a business is rarely sold for less than its assets.'; low = assets; if (mid < assets) mid = assets; if (high < assets) high = assets * 1.1; }
    var cf = (ebitda - capex) * (1 - tax), inc = cf > 0 ? cf * (1 + g) / (r - g) : 0;
    var eqLow = low + cash - debt, eqHigh = high + cash - debt, eqMid = mid + cash - debt;

    html = '<p class="vc-kicker">Estimated business value</p><p class="vc-big">' + money(low) + ' – ' + money(high) + '</p>' +
      '<p class="vc-mid">Midpoint about <b>' + money(mid) + '</b> · ' + (mk.basis === 'SDE' ? 'owner earnings' : 'EBITDA') + ' of ' + exact(mk.base) + ' × ' + x(mk.m) + '</p>' +
      ((cash || debt) ? '<p class="vc-mid">What you might keep after paying debts and keeping the cash: <b>' + money(eqLow) + ' – ' + money(eqHigh) + '</b></p>' : '') +
      (floorNote ? '<p class="vc-note">' + floorNote + '</p>' : '') +
      '<div class="vc-methods">' +
      '<div><small>Main method</small><b>' + money(mid) + '</b><span>Earnings × market multiple</span></div>' +
      '<div><small>Check 1</small><b>' + money(rc.mid) + '</b><span>Revenue × industry multiple</span></div>' +
      '<div><small>Check 2</small><b>' + (inc > 0 ? money(inc) : 'n/a') + '</b><span>Income approach</span></div></div>' +
      '<p class="vc-note">' + compare(mid, rc.mid) + (inc > 0 ? incomeNote(mid, inc, mk.basis) : ' The income check is not meaningful here: little profit is left after paying a manager to replace the owner and investing in equipment.') + '</p>' +
      '<details class="vc-how"><summary>Show the calculation</summary>' +
      '<h4>1. Adjusted earnings</h4>' + li([
        'Owner earnings (SDE) = profit before tax ' + exact(profit) + ' + owner pay ' + exact(pay) + ' + interest ' + exact(intr) + ' + depreciation ' + exact(da) + ' + one-off and personal costs ' + exact(one) + ' = ' + exact(sde) + '.',
        'EBITDA = SDE − ' + owners + ' replacement manager(s) at ' + exact(mgr) + ' = ' + exact(ebitda) + '.']) +
      '<h4>2. Quality adjustment</h4>' + li(adjLines.concat(['Total ' + pct(raw) + (raw !== adj ? ', capped at ' + pct(adj) : '') + '. Applied to the multiple.'])) +
      '<h4>3. Main method</h4>' + li(mk.lines) +
      '<h4>4. Check 1: revenue</h4>' + li([rc.line]) +
      '<h4>5. Check 2: income approach</h4>' + li([
        'Cash a buyer keeps each year = (EBITDA ' + exact(ebitda) + ' − equipment spending ' + exact(capex) + ') × (1 − ' + Math.round(tax * 100) + '% tax) = ' + exact(cf) + '.',
        'Value = cash × (1 + 3% growth) ÷ (' + Math.round(r * 100) + '% required return − 3% growth) = ' + (inc > 0 ? exact(inc) : 'n/a') + '.',
        'This is the capitalisation of earnings method described by Pratt and the continuing-value formula used by McKinsey and Damodaran.']) +
      '<h4>6. From business value to what the owner keeps</h4>' + li(['Business value + cash ' + exact(cash) + ' − debt ' + exact(debt) + ' = ' + exact(eqMid) + ' at the midpoint.']) +
      '<p class="vc-src">Sources: <a href="#src-bbs">BizBuySell</a>, <a href="#src-ds">DealStats</a>, <a href="#src-dam">Damodaran</a>, <a href="#src-methods">method references</a>. Quality weights are Soliton Power’s simplified judgement, based on the factors in these sources and IRS Revenue Ruling 59-60.</p></details>' +
      '<p class="vc-warn">Approximate only. Not a valuation. Confirm with a certified professional.</p>';
    render(out, html);
  }

  function fillSectors() {
    document.querySelectorAll('select.vc-sector').forEach(function (s) {
      s.innerHTML = SECTORS.map(function (o) { return '<option value="' + o.id + '">' + o.name + '</option>'; }).join('');
    });
    var tb = byId('vc-sector-table');
    if (tb) tb.innerHTML = SECTORS.map(function (o) {
      return '<tr><td>' + o.name + '</td><td>' + x(o.sde) + '</td><td>' + x(o.rev) + '</td><td>' + (o.dam ? x(o.dam) + ' <small>' + o.damName + '</small>' : '<small>not meaningful</small>') + '</td></tr>';
    }).join('');
  }
  function setCurrency(code) {
    if (code) CUR = code === 'CAD' ? 'C$' : 'US$';
    var c = CUR === 'C$' ? 'CAD' : 'USD';
    document.querySelectorAll('.vc-cur-toggle button').forEach(function (b) { var on = b.getAttribute('data-cur') === c; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    document.querySelectorAll('.vc-cur').forEach(function (s) { s.textContent = CUR; });
  }
  function formatInput(el) {
    var raw = String(el.value), neg = /^\s*[-\u2212]/.test(raw), d = raw.replace(/[^0-9]/g, '');
    if (!d) { el.value = neg ? '-' : ''; return; }
    el.value = (neg ? '-' : '') + parseInt(d, 10).toLocaleString('en-US');
  }

  function init() {
    if (!byId('vc')) return;
    fillSectors();
    document.querySelectorAll('.vc-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('.vc-tab').forEach(function (t) { var on = t === b; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); byId(t.getAttribute('aria-controls')).hidden = !on; });
        // carry shared answers across
        var from = b.id === 'vc-tab-adv' ? 'b-' : 'a-', to = b.id === 'vc-tab-adv' ? 'a-' : 'b-';
        ['sector', 'country', 'rev', 'profit', 'pay'].forEach(function (k) {
          var f = byId(from + k), t2 = byId(to + k);
          if (!f || !t2 || !f.value) return;
          if (k === 'sector' || k === 'country' || !t2.value) t2.value = f.value;
        });
        var cc = byId(to + 'country'); if (cc) cc.dispatchEvent(new Event('change', { bubbles: true }));
        basic(); advanced();
      });
    });
    var root = byId('vc');
    root.addEventListener('input', function (e) { if (e.target.matches('.vc-num')) { var p = e.target.selectionStart, len = e.target.value.length; formatInput(e.target); var d = e.target.value.length - len; try { e.target.setSelectionRange(p + d, p + d); } catch (_) {} } basic(); advanced(); });
    document.querySelectorAll('.vc-cur-toggle button').forEach(function (b) { b.addEventListener('click', function () { setCurrency(b.getAttribute('data-cur')); basic(); advanced(); }); });
    document.querySelectorAll('.vc-country').forEach(function (c) { c.addEventListener('change', function () { setCurrency(c.value === 'CA' ? 'CAD' : 'USD'); document.querySelectorAll('.vc-country').forEach(function (o) { o.value = c.value; }); }); });
    var taxTouched = false; var tx = byId('a-tax'); if (tx) tx.addEventListener('change', function () { taxTouched = true; });
    var ac = byId('a-country'); if (ac) ac.addEventListener('change', function () { if (!taxTouched && tx) tx.value = ac.value === 'CA' ? '0.12' : '0.25'; });
    root.addEventListener('change', function () { basic(); advanced(); });
    if (location.hash === '#advanced') { var t = byId('vc-tab-adv'); if (t) t.click(); }
    setCurrency('USD');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
