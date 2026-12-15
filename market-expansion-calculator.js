/* Market Expansion Calculator. Frameworks: GE-McKinsey nine-box (market attractiveness x ability to win),
   Ghemawat's CAGE distance framework with Frankel & Rose trade effects, Bain/Zook adjacency research,
   Uppsala internationalization model, and NPV/payback with a reference-class stress test (Lovallo & Kahneman). */
(function () {
  'use strict';
  var C = window.SPCalc;
  if (!C) return;
  var v = C.val, sel = C.sel, byId = C.byId;

  function cell(a, b) {
    var t = function (s) { return s < 100 / 3 ? 0 : s < 200 / 3 ? 1 : 2; };
    var ra = t(a), rb = t(b), sum = ra + rb;
    var kind = sum >= 3 ? 'grow' : sum === 2 ? 'select' : 'hold';
    return { ra: ra, rb: rb, kind: kind };
  }
  var VERDICT = {
    grow: ['Strong case to expand', 'The market is attractive and you are well placed to win there. In the GE-McKinsey matrix this is an “invest and grow” position.'],
    select: ['Expand selectively: test first', 'The case is mixed. In the GE-McKinsey matrix this is a “selective” position: run a small, low-cost test before committing.'],
    hold: ['Hold off for now', 'The market is not attractive enough, or you are not yet well placed to win there. In the GE-McKinsey matrix this is a “harvest or avoid” position.']
  };
  function grid(a, b) {
    var c = cell(a, b), html = '<div class="cx-grid" role="img" aria-label="Nine-box position: market attractiveness ' + Math.round(a) + ' out of 100, ability to win ' + Math.round(b) + ' out of 100">';
    for (var r = 2; r >= 0; r--) for (var col = 0; col < 3; col++) {
      var k = r + col >= 3 ? 'g' : r + col === 2 ? 's' : 'h';
      html += '<span class="cx-c cx-' + k + (r === c.ra && col === c.rb ? ' on' : '') + '"></span>';
    }
    html += '<i class="cx-dot" style="left:' + C.clip(b, 3, 97) + '%;bottom:' + C.clip(a, 3, 97) + '%"></i></div>' +
      '<div class="cx-axes"><span>↑ Market attractiveness</span><span>Ability to win →</span></div>';
    return html;
  }

  /* ---------- Basic ---------- */
  function basic() {
    var out = byId('b-result');
    var A = C.wavg([[C.to100(v('b-size')), 0.35], [C.to100(v('b-growth')), 0.35], [C.to100(v('b-comp')), 0.30]]);
    var B = C.wavg([[C.to100(v('b-demand')), 0.35], [C.to100(v('b-ready')), 0.35], [C.to100(v('b-dist')), 0.30]]);
    var c = cell(A, B), vd = VERDICT[c.kind], type = sel('b-type');
    var gate = v('b-ready') <= 1;
    var html = '<p class="vc-kicker">Our read</p><p class="vc-big cx-verdict">' + (gate ? 'Fix the home business first' : vd[0]) + '</p>' +
      '<p class="vc-mid">' + (gate ? 'Bain’s research found expansion works best from a strong, profitable core. Expanding before the home business is profitable usually spreads money and attention too thin.' : vd[1]) + '</p>' +
      grid(A, B) + C.bar('Market attractiveness', A, 'Size, growth and competition') + C.bar('Ability to win', B, 'Demand evidence, readiness and how different the market is') +
      (type === 'country' ? '<p class="vc-note">Crossing a border adds distance in language, rules, geography and income. Trade data show it matters: a shared language is linked with about three times as much trade between countries, and trade falls by about 1.1% for every 1% increase in distance. The advanced version measures this.</p>' : '') +
      '<details class="vc-how"><summary>Show the calculation</summary>' + C.li([
        'Market attractiveness = size 35% + growth 35% + competition 30%. Each answer 1 to 5 is turned into 0 to 100: ' + Math.round(A) + '/100.',
        'Ability to win = demand evidence 35% + readiness 35% + closeness of the market 30%: ' + Math.round(B) + '/100.',
        'Each axis is split into thirds (low, medium, high), giving the nine boxes of the GE-McKinsey matrix. The three top-right boxes mean invest, the diagonal means selective, the bottom-left boxes mean hold off.',
        'If the home business is not yet profitable, we override the result: Bain found that only about one in four moves beyond the core succeeds, and they succeed mainly from a strong core.'
      ]) + '<p class="vc-src">Sources: <a href="#src-mck">McKinsey nine-box</a>, <a href="#src-cage">Ghemawat CAGE</a>, <a href="#src-bain">Bain adjacency research</a>. The weights are our simplified judgement. The advanced version adds 25 factors and the money.</p></details>' + C.warn;
    C.render(out, html);
  }

  /* ---------- Advanced ---------- */
  function setType() {
    var intl = sel('a-type') === 'country';
    document.querySelectorAll('.cx-intl').forEach(function (e) { e.hidden = !intl; });
    document.querySelectorAll('.cx-dom').forEach(function (e) { e.hidden = intl; });
  }
  function cageWeights() {
    var s = sel('a-sells'), w = { C: 0.25, A: 0.25, G: 0.25, E: 0.25 };
    if (w[s] !== undefined) { w = { C: 0.2, A: 0.2, G: 0.2, E: 0.2 }; w[s] = 0.4; }
    return w;
  }
  function npv(R, gm, entry, fixed, ramp, r, years) {
    var cum = -entry, val = -entry, pay = null, rows = [];
    for (var t = 1; t <= years; t++) {
      var rev = R * Math.min(1, t / ramp), p = rev * gm - fixed;
      val += p / Math.pow(1 + r, t); cum += p;
      if (pay === null && cum >= 0) pay = t;
      rows.push([t, rev, p, cum]);
    }
    return { npv: val, pay: pay, rows: rows };
  }
  function advanced() {
    setType();
    var out = byId('a-result'), intl = sel('a-type') === 'country';
    var attr = [['Market size', 'a-size', 0.20], ['Market growth', 'a-growth', 0.20], ['Competition', 'a-rival', 0.15], ['Customer price pressure', 'a-buyer', 0.10],
      ['Profit margins', 'a-margin', 0.15], ['Barriers and regulation', 'a-barrier', 0.10], ['Stability', 'a-stab', 0.10]];
    var abil = [['Product fit', 'a-fit', 0.20], ['Demand evidence', 'a-demand', 0.20], ['Local partner or channel', 'a-channel', 0.15], ['Brand and references', 'a-brand', 0.10],
      ['Cost and price position', 'a-cost', 0.15], ['Team capacity', 'a-team', 0.10], ['Cash runway', 'a-cash', 0.10]];
    var A = C.wavg(attr.map(function (f) { return [C.to100(v(f[1])), f[2]]; }));
    var S3 = C.wavg(abil.map(function (f) { return [C.to100(v(f[1])), f[2]]; }));
    var dims = {
      C: [['a-lang'], ['a-norms']],
      A: intl ? [['a-rules'], ['a-bloc'], ['a-curr'], ['a-polit']] : [['a-rules']],
      G: intl ? [['a-km'], ['a-tz']] : [['a-km']],
      E: [['a-income'], ['a-infra']]
    };
    var dScore = {};
    Object.keys(dims).forEach(function (k) { dScore[k] = C.wavg(dims[k].map(function (d) { return [C.to100(v(d[0])), 1]; })); });
    var w = cageWeights();
    var CL = dScore.C * w.C + dScore.A * w.A + dScore.G * w.G + dScore.E * w.E;
    var B = 0.65 * S3 + 0.35 * CL;
    var c = cell(A, B), vd = VERDICT[c.kind];
    var gate = v('a-cash') <= 1 && v('a-team') <= 1;
    var names = { C: 'Cultural', A: 'Administrative', G: 'Geographic', E: 'Economic' };
    var weakest = Object.keys(dScore).sort(function (x, y) { return dScore[x] - dScore[y]; })[0];

    // gravity context (international only)
    var grav = '';
    if (intl) {
      var km = { 5: 600, 3: 2500, 1: 8000 }[v('a-km')] || 2500;
      var ties = (v('a-lang') >= 5 ? 3 : 1) * (v('a-bloc') >= 5 ? 4.3 : 1) * (v('a-curr') >= 5 ? 4.4 : 1) * (sel('a-border') === 'yes' ? 1.8 : 1);
      var dist = Math.pow(km / 1000, -1.1), parts = [];
      if (v('a-lang') >= 5) parts.push('shared language ×3');
      if (v('a-bloc') >= 5) parts.push('trade agreement ×4.3');
      if (v('a-curr') >= 5) parts.push('same currency ×4.4');
      if (sel('a-border') === 'yes') parts.push('shared border ×1.8');
      grav = '<div class="vc-check"><b>Trade-data context (Frankel and Rose, via Ghemawat):</b> at about ' + km.toLocaleString('en-US') + ' km, distance alone means countries trade about <b>' + (dist >= 1 ? dist.toFixed(1) + ' times' : Math.round(dist * 100) + '%') + '</b> as much as countries 1,000 km apart. ' +
        (parts.length ? 'Your ties (' + parts.join(', ') + ') are linked with about <b>' + (ties >= 10 ? Math.round(ties) : ties.toFixed(1)) + ' times</b> as much trade as similar countries without them.' : 'You have none of the ties that boost trade most: a shared language, trade agreement, currency or border.') +
        ' These are averages across countries and the effects overlap, so read them as a guide to how much easier selling there tends to be, not a forecast.</div>';
    }
    // money
    var money = '', fin = null;
    if (C.has('a-rev')) {
      var R = C.num('a-rev'), gm = C.clip(C.num('a-gm'), 0, 100) / 100 || 0.4, entry = C.num('a-entry'), fixed = C.num('a-fixed'), ramp = v('a-ramp') || 3, r = v('a-r') || 0.18;
      var base = npv(R, gm, entry, fixed, ramp, r, 5);
      var stress = npv(R * 0.7, gm, entry, fixed, Math.ceil(ramp * 1.5), r, 5);
      var be = gm > 0 ? fixed / gm : 0, share = C.has('a-mkt') && C.num('a-mkt') > 0 ? R / C.num('a-mkt') : null;
      fin = { base: base, stress: stress };
      money = '<div class="vc-methods">' +
        '<div><small>5-year value (NPV)</small><b>' + C.money(base.npv) + '</b><span>At a ' + Math.round(r * 100) + '% required return</span></div>' +
        '<div><small>Pays back</small><b>' + (base.pay ? 'Year ' + base.pay : 'Not in 5 yrs') + '</b><span>Cash in ≥ money spent</span></div>' +
        '<div><small>Stress test</small><b>' + C.money(stress.npv) + '</b><span>Sales 30% lower, ramp 50% slower</span></div></div>' +
        '<p class="vc-note">Break-even sales there: about <b>' + C.money(be) + '</b> a year to cover the local fixed costs.' + (share !== null ? ' Your target is <b>' + C.pct(share, 1) + '</b> of the market' + (share > 0.1 ? ', which is ambitious for a new entrant: check it against what similar businesses achieved.' : '.') : '') + '</p>';
    }
    var finTxt = fin ? (fin.base.npv > 0 && fin.stress.npv > 0 ? ' The numbers pay back even under the stress test.' : fin.base.npv > 0 ? ' The numbers work in the base case but not under the stress test, so the plan is fragile: lower the entry cost or start smaller.' : ' The numbers do not pay back within five years at your required return.') : '';
    var mode = sel('a-mode'), modeTxt = '';
    if (CL < 55 && (mode === 'office' || mode === 'acquire')) modeTxt = ' The market is far from yours on the CAGE measures, so the Uppsala research suggests a lower-commitment start, such as selling through a local partner, before opening your own office or buying a business.';
    else if (mode === 'acquire') modeTxt = ' If you buy a local business to enter, remember that studies put the share of acquisitions that disappoint at 70% to 90%: do thorough due diligence.';

    var html = '<p class="vc-kicker">Our read</p><p class="vc-big cx-verdict">' + (gate ? 'Build capacity first' : vd[0]) + '</p>' +
      '<p class="vc-mid">' + (gate ? 'You do not yet have the team or cash to support a new market. Expansion usually takes longer and costs more than planned.' : vd[1]) + finTxt + modeTxt + '</p>' +
      grid(A, B) + C.bar('Market attractiveness', A) + C.bar('Ability to win', B, 'Your strengths 65% + closeness of the market 35%') +
      C.bar('Closeness of the market (CAGE)', CL, 'Biggest gap: ' + names[weakest].toLowerCase() + ' distance') + grav + money +
      '<details class="vc-how"><summary>Show the calculation</summary>' +
      '<h4>1. Market attractiveness (GE-McKinsey, Porter)</h4>' + C.li(attr.map(function (f) { return f[0] + ': ' + Math.round(C.to100(v(f[1]))) + '/100 × ' + Math.round(f[2] * 100) + '%'; }).concat(['Total: ' + Math.round(A) + '/100.'])) +
      '<h4>2. Your strengths there</h4>' + C.li(abil.map(function (f) { return f[0] + ': ' + Math.round(C.to100(v(f[1]))) + '/100 × ' + Math.round(f[2] * 100) + '%'; }).concat(['Total: ' + Math.round(S3) + '/100.'])) +
      '<h4>3. Distance (Ghemawat CAGE)</h4>' + C.li(Object.keys(dScore).map(function (k) { return names[k] + ': ' + Math.round(dScore[k]) + '/100 (closeness), weight ' + Math.round(w[k] * 100) + '%'; }).concat(['Weights follow what you sell: Ghemawat shows some industries are far more sensitive to one kind of distance.', 'Closeness: ' + Math.round(CL) + '/100. Ability to win = 65% × ' + Math.round(S3) + ' + 35% × ' + Math.round(CL) + ' = ' + Math.round(B) + '/100.'])) +
      '<h4>4. Nine-box position</h4>' + C.li(['Each axis is split into thirds. Attractiveness ' + Math.round(A) + ', ability ' + Math.round(B) + ': ' + vd[0].toLowerCase() + '.']) +
      (fin ? '<h4>5. Money (NPV and payback)</h4>' + C.li(fin.base.rows.map(function (rw) { return 'Year ' + rw[0] + ': sales ' + C.exact(rw[1]) + ', profit after local costs ' + C.exact(rw[2]) + ', running total after the entry cost ' + C.exact(rw[3]); }).concat([
        'NPV = −entry cost + Σ profit ÷ (1 + required return)^year over 5 years. No value is counted after year 5, which keeps it cautious.',
        'Stress test: sales 30% lower and the ramp-up 50% longer, because new plans are usually too optimistic (Lovallo and Kahneman). These two settings are our assumption.'])) : '') +
      '<p class="vc-src">Sources: <a href="#src-mck">McKinsey</a>, <a href="#src-cage">Ghemawat</a>, <a href="#src-bain">Bain</a>, <a href="#src-more">supporting research</a>. Weights are Soliton Power’s simplified judgement based on these frameworks.</p></details>' + C.warn;
    C.render(out, html);
  }
  C.init({ basic: basic, advanced: advanced, init: setType });
})();
