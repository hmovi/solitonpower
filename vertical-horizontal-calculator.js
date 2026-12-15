/* Vertical vs Horizontal Growth Calculator. Frameworks: Stuckey & White (McKinsey) on when to vertically integrate,
   Williamson's transaction cost economics (asset specificity, frequency, uncertainty), Bain/Zook adjacency research
   (steps from the core and their odds of success), Bain retail adjacency principles, Berger & Ofek diversification discount. */
(function () {
  'use strict';
  var C = window.SPCalc;
  if (!C) return;
  var v = C.val, sel = C.sel, byId = C.byId;

  // Bain/Zook: odds fall with distance from the core. 2 steps ~28%, 3 steps <10% (Zook and Allen, as reported);
  // average adjacency ~25%. The 0- and 1-step points and 4-5 steps are our interpolation.
  var ODDS = [[0, 0.50], [1, 0.35], [2, 0.28], [3, 0.09], [4, 0.06], [5, 0.04]];
  function odds(s) {
    s = C.clip(s, 0, 5);
    for (var i = 1; i < ODDS.length; i++) if (s <= ODDS[i][0]) { var a = ODDS[i - 1], b = ODDS[i]; return a[1] + (s - a[0]) / (b[0] - a[0]) * (b[1] - a[1]); }
    return 0.04;
  }
  var REASONS = {
    vmf: { score: 1, valid: true, t: 'The market for that step is unreliable or has very few players' },
    power: { score: 0.8, valid: true, t: 'Suppliers or distributors have far more power and squeeze us' },
    stage: { score: 0.6, valid: true, t: 'The market is new or shrinking and partners are missing or leaving' },
    margin: { score: 0, valid: false, t: 'To capture the margin others make' },
    supply: { score: 0, valid: false, t: 'To secure supply, although suppliers are plentiful' },
    volatility: { score: 0, valid: false, t: 'To make our earnings steadier' },
    closer: { score: 0, valid: false, t: 'To get closer to customers' }
  };
  function pv(annual, years, ramp, r) {
    var s = 0;
    for (var t = 1; t <= years; t++) s += annual * Math.min(1, t / ramp) / Math.pow(1 + r, t);
    return s;
  }
  function recommend(V, H, core01, spurious, roomInCore) {
    if (core01 < 0.3) return ['Strengthen your core first', 'Bain’s research found that moves beyond the core succeed mainly when the core business is strong. Fix profitability and market position at home before adding a new stage or a new line.'];
    if (roomInCore) return ['Grow the core first', 'You still see plenty of room to grow in your current business. Bain found most companies under-exploit their core, and that growing market share in the core is usually the safest growth of all. Keep the better option below as the next move.'];
    if (V < 45 && H < 45) return ['Neither looks strong yet', 'Both options score low. Look for a move closer to your current customers and skills, or keep winning share in your core.'];
    if (V >= 60 && H >= 60 && Math.abs(V - H) < 10) return ['Both are sound: sequence them', 'Both options pass most tests. Do not start both at once: begin with the one with the better odds and expected value, and keep the other for later.'];
    if (V > H) return ['Lean vertical', spurious ? 'Vertical scores higher, but your main reason is one McKinsey calls spurious. Check the tests below, and consider a long-term contract, joint venture or partnership instead of owning the stage.' : 'Vertical integration scores higher. McKinsey’s advice still applies: integrate only if it is necessary, and consider a long-term contract, joint venture or partnership first.'];
    return ['Lean horizontal', 'Expanding into a related product, segment or channel scores higher. Bain found the best odds come from moves that stay close to your existing customers and skills.'];
  }
  function opt(title, score, p, best, sub) {
    return '<div class="cx-opt' + (best ? ' best' : '') + '"><h4>' + title + '</h4><b class="big">' + Math.round(score) + '<small>/100</small></b>' +
      '<div class="cx-track"><i style="width:' + Math.round(C.clip(score, 0, 100)) + '%"></i></div><small>Historical odds of success: about ' + Math.round(p * 100) + '%' + (sub ? '<br>' + sub : '') + '</small></div>';
  }
  function tests(arr) { return '<ul class="cx-tests">' + arr.map(function (t) { return '<li class="' + t[0] + '">' + t[1] + '</li>'; }).join('') + '</ul>'; }

  /* ---------- Basic ---------- */
  function basic() {
    var out = byId('b-result');
    var core01 = (v('b-core') - 1) / 4;
    var r = REASONS[sel('b-vreason')] || REASONS.vmf;
    var vmf = 0.55 * v('b-vsupp') + 0.45 * v('b-vspec');
    var V = 100 * C.clip(0.5 * vmf + 0.25 * r.score + 0.25 * core01 - (r.valid ? 0 : 0.2), 0, 1);
    var hs = 0.5 + 2 * v('b-hcust') + 2 * v('b-hskill');
    var mkt = v('b-hmkt') / 2;
    var H = 100 * C.clip(0.5 * (5 - hs) / 5 + 0.3 * mkt + 0.2 * core01, 0, 1);
    var pV = odds(1.5), pH = odds(hs);
    var rc = recommend(V, H, core01, !r.valid, false);
    var html = '<p class="vc-kicker">Our read</p><p class="vc-big cx-verdict">' + rc[0] + '</p><p class="vc-mid">' + rc[1] + '</p>' +
      '<div class="cx-two">' + opt('Vertical: own a step in your supply chain', V, pV, V >= H, '') + opt('Horizontal: new products, segments or channels', H, pH, H > V, 'About ' + hs.toFixed(1) + ' steps from your core') + '</div>' +
      tests([
        [vmf >= 0.6 ? 'ok' : vmf >= 0.3 ? 'mid' : 'no', vmf >= 0.6 ? 'Vertical market failure test: there are few partners and specific investments, a classic reason to integrate.' : vmf >= 0.3 ? 'Vertical market failure test: partly met. A long-term contract may protect you just as well.' : 'Vertical market failure test: not met. The market works, so buying from it is usually cheaper than owning the step.'],
        [r.valid ? 'ok' : 'no', r.valid ? 'Your reason for vertical growth is one McKinsey counts as valid.' : 'Your reason for vertical growth is one McKinsey calls spurious: “' + r.t.toLowerCase() + '”.'],
        [hs <= 1.5 ? 'ok' : hs <= 2.5 ? 'mid' : 'no', 'The horizontal move is about ' + hs.toFixed(1) + ' steps from your core. Bain found the odds fall sharply beyond about two steps.']
      ]) +
      '<details class="vc-how"><summary>Show the calculation</summary>' + C.li([
        'Core strength: ' + Math.round(core01 * 100) + '/100.',
        'Vertical market failure (Williamson, McKinsey): 55% × few partners + 45% × specific investment = ' + Math.round(vmf * 100) + '/100.',
        'Vertical score = 50% market failure + 25% strength of your reason + 25% core strength' + (r.valid ? '' : ' − 20 points for a spurious reason') + ' = ' + Math.round(V) + '/100.',
        'Steps from the core (Bain): 0.5 + 2 × customer difference + 2 × skills difference = ' + hs.toFixed(1) + ' steps.',
        'Horizontal score = 50% closeness to the core + 30% market growth and margin + 20% core strength = ' + Math.round(H) + '/100.',
        'Historical odds come from Bain’s research (about 28% at two steps, under 10% at three). We assume a vertical move is about 1.5 steps away in the basic version.'
      ]) + '<p class="vc-src">Sources: <a href="#src-mck">McKinsey</a>, <a href="#src-tce">Williamson</a>, <a href="#src-bain">Bain</a>. The weights are our simplified judgement. The advanced version adds the money and 20 more factors.</p></details>' + C.warn;
    C.render(out, html);
  }

  /* ---------- Advanced ---------- */
  function advanced() {
    var out = byId('a-result');
    var core01 = ((v('a-pos') - 1) / 4 + (v('a-health') - 1) / 4) / 2;
    var room = sel('a-full') === 'plenty';
    var r = REASONS[sel('a-vreason')] || REASONS.vmf;
    var vmf = 0.4 * v('a-vsupp') + 0.3 * v('a-vspec') + 0.15 * v('a-vfreq') + 0.15 * v('a-vunc');
    var other = Math.max(v('a-vpower'), r === REASONS.stage ? v('a-vstage') : 0.5 * v('a-vstage'));
    var vsteps = v('a-vskill') || 2, skillFit = (4 - vsteps) / 3;
    var V = 100 * C.clip(0.40 * vmf + 0.20 * other + 0.20 * skillFit + 0.20 * core01 - (r.valid ? 0 : 0.2), 0, 1);
    var hd = [['Customers', 'a-hcust'], ['Competitors', 'a-hcomp'], ['Costs and assets', 'a-hcost'], ['Channels', 'a-hchan'], ['Skills and technology', 'a-hcap']];
    var hs = hd.reduce(function (s, d) { return s + v(d[1]); }, 0);
    var mkt = (v('a-hgrow') + v('a-hmarg')) / 2;
    var H = 100 * C.clip(0.45 * (5 - hs) / 5 + 0.30 * mkt + 0.25 * core01, 0, 1);
    var pV = odds(vsteps), pH = odds(hs);
    var principles = (hs <= 1.5 ? 1 : 0) + (v('a-hmarg') >= 1 ? 1 : 0) + (v('a-hgrow') >= 1 ? 1 : 0);
    var retail = ['about 6%', 'about 30%', 'about 60%', 'slightly above 60%'][principles];
    var rr = v('a-r') || 0.18;

    // money
    var money = '', fin = {};
    if (C.has('a-vvol')) {
      var gain = C.num('a-vvol') * C.clip(C.num('a-vmargin'), 0, 100) / 100 - C.num('a-vover');
      fin.vpv = pv(gain, 10, 2, rr); fin.vinv = C.num('a-vinv'); fin.vev = pV * fin.vpv - fin.vinv; fin.vgain = gain;
    }
    if (C.has('a-hrev')) {
      var hp = C.num('a-hrev') * C.clip(C.num('a-hgm'), 0, 100) / 100, yrs = v('a-hyears') || 3;
      fin.hpv = pv(hp, 10, yrs, rr); fin.hinv = C.num('a-hinv'); fin.hev = pH * fin.hpv - fin.hinv; fin.hprofit = hp; fin.yrs = yrs;
    }
    if (fin.vpv !== undefined || fin.hpv !== undefined) {
      money = '<div class="vc-methods">' +
        '<div><small>Vertical: if it works</small><b>' + (fin.vpv !== undefined ? C.money(fin.vpv - fin.vinv) : 'n/a') + '</b><span>Value over 10 years, after the investment</span></div>' +
        '<div><small>Horizontal: if it works</small><b>' + (fin.hpv !== undefined ? C.money(fin.hpv - fin.hinv) : 'n/a') + '</b><span>Value over 10 years, after the investment</span></div>' +
        '<div><small>Risk-weighted</small><b>' + (fin.vev !== undefined ? 'V ' + C.money(fin.vev) : '') + (fin.vev !== undefined && fin.hev !== undefined ? '<br>' : '') + (fin.hev !== undefined ? 'H ' + C.money(fin.hev) : '') + '</b><span>Odds × value − investment</span></div></div>';
    }
    var rc = recommend(V, H, core01, !r.valid, room);
    var evs = [fin.vev, fin.hev].filter(function (x) { return x !== undefined; });
    if (evs.length && evs.every(function (x) { return x < 0; })) rc = [rc[0], rc[1] + ' On your numbers, ' + (evs.length > 1 ? 'neither move pays back' : 'the move does not pay back') + ' once you allow for the historical odds of success. Lower the investment, test on a small scale first, or look for a move with better odds.'];
    else if (fin.vev !== undefined && fin.hev !== undefined && ((fin.vev > fin.hev) !== (V >= H))) rc = [rc[0], rc[1] + ' Note that the money points the other way: the ' + (fin.vev > fin.hev ? 'vertical' : 'horizontal') + ' option has the higher risk-weighted value. Check your assumptions on both.'];
    if (rc[0].indexOf('Both') === 0 && fin.vev !== undefined && fin.hev !== undefined && !evs.every(function (x) { return x < 0; })) rc = [rc[0], rc[1] + ' On your numbers, start with the ' + (fin.vev > fin.hev ? 'vertical' : 'horizontal') + ' move: its risk-weighted value is higher.'];
    var tl = [
      [core01 >= 0.5 ? 'ok' : core01 >= 0.3 ? 'mid' : 'no', 'Core strength ' + Math.round(core01 * 100) + '/100. Bain: adjacency moves succeed mainly from a strong core with leadership economics.'],
      [room ? 'mid' : 'ok', room ? 'You see plenty of room left in the core. Most companies under-exploit it; growing share there is usually the lowest-risk growth.' : sel('a-full') === 'some' ? 'Some room left in the core: keep growing it alongside any new move.' : 'Little room left in the core, so growing beyond it makes sense.'],
      [vmf >= 0.6 ? 'ok' : vmf >= 0.3 ? 'mid' : 'no', 'Vertical market failure ' + Math.round(vmf * 100) + '/100. ' + (vmf >= 0.6 ? 'Few partners, specific investments and frequent dealings: the conditions Williamson and McKinsey say favour owning the step.' : vmf >= 0.3 ? 'Partly met: a long-term contract, joint venture or owning only the specialised assets may be enough.' : 'Not met: the market works, so buying from it is usually cheaper and more flexible.')],
      [r.valid ? 'ok' : 'no', r.valid ? 'Your main reason is one of McKinsey’s four valid reasons to integrate.' : 'McKinsey calls your main reason spurious (“' + r.t.toLowerCase() + '”): it rarely justifies owning the step.'],
      [vsteps <= 1 ? 'ok' : vsteps <= 2 ? 'mid' : 'no', 'Skills needed for the new stage: ' + (vsteps <= 1 ? 'similar to yours.' : vsteps <= 2 ? 'somewhat different. McKinsey warns that entering a new stage is often harder than managers expect.' : 'very different, which makes the move about three steps from your core.')],
      [hs <= 1.5 ? 'ok' : hs <= 2.5 ? 'mid' : 'no', 'Horizontal move: ' + hs.toFixed(1) + ' steps from your core. Bain found odds fall sharply beyond 1.5 to 2 steps.'],
      [principles >= 2 ? 'ok' : principles === 1 ? 'mid' : 'no', principles + ' of 3 Bain retail principles met (close to the core, higher margins, growing market). In that study, success rates were ' + retail + '.'],
      [hs >= 3.5 ? 'no' : 'ok', hs >= 3.5 ? 'This is close to unrelated diversification. Berger and Ofek found diversified US firms were valued 13% to 15% below the sum of their parts.' : 'Not an unrelated diversification.']
    ];
    if (sel('a-vmode') === 'buy' || sel('a-hmode') === 'buy') tl.push(['mid', 'You plan to buy a company. Studies put the share of acquisitions that fail to meet expectations at 70% to 90%: price, due diligence and integration decide the result.']);

    var html = '<p class="vc-kicker">Our read</p><p class="vc-big cx-verdict">' + rc[0] + '</p><p class="vc-mid">' + rc[1] + '</p>' +
      '<div class="cx-two">' + opt('Vertical (' + (sel('a-vdir') === 'forward' ? 'forward: toward customers' : 'backward: toward suppliers') + ')', V, pV, V >= H, 'About ' + vsteps + ' step' + (vsteps > 1 ? 's' : '') + ' from your core') +
      opt('Horizontal (' + C.label('a-htype').toLowerCase() + ')', H, pH, H > V, 'About ' + hs.toFixed(1) + ' steps from your core') + '</div>' + money + tests(tl) +
      '<details class="vc-how"><summary>Show the calculation</summary>' +
      '<h4>1. Core strength (Bain)</h4>' + C.li(['Average of market position and health: ' + Math.round(core01 * 100) + '/100.']) +
      '<h4>2. Vertical score (McKinsey, Williamson)</h4>' + C.li([
        'Market failure = 40% few partners + 30% asset specificity + 15% frequency + 15% uncertainty = ' + Math.round(vmf * 100) + '/100.',
        'Other valid reasons (power imbalance, young or declining market): ' + Math.round(other * 100) + '/100.',
        'Skills fit: ' + Math.round(skillFit * 100) + '/100 (' + vsteps + ' step' + (vsteps > 1 ? 's' : '') + ' from the core).',
        'Vertical = 40% market failure + 20% other reasons + 20% skills fit + 20% core' + (r.valid ? '' : ' − 20 points (spurious reason)') + ' = ' + Math.round(V) + '/100.']) +
      '<h4>3. Horizontal score (Bain)</h4>' + C.li(hd.map(function (d) { return d[0] + ': ' + v(d[1]) + ' step'; }).concat([
        'Steps from the core = ' + hs.toFixed(1) + ' (0 = same as today, 5 = completely new).',
        'Market = average of growth and margin compared with your core: ' + Math.round(mkt * 100) + '/100.',
        'Horizontal = 45% closeness + 30% market + 25% core = ' + Math.round(H) + '/100.'])) +
      '<h4>4. Historical odds</h4>' + C.li(['From Bain’s adjacency research: about 28% two steps from the core, under 10% at three, about 25% on average. Vertical: ' + Math.round(pV * 100) + '%. Horizontal: ' + Math.round(pH * 100) + '%. The 0-, 1-, 4- and 5-step values are our interpolation.']) +
      (fin.vpv !== undefined || fin.hpv !== undefined ? '<h4>5. Money</h4>' + C.li([].concat(
        fin.vpv !== undefined ? ['Vertical yearly gain = volume × the margin you capture − extra overhead = ' + C.exact(fin.vgain) + '. Present value over 10 years at ' + Math.round(rr * 100) + '% (half in year 1) = ' + C.exact(fin.vpv) + '. Risk-weighted = ' + Math.round(pV * 100) + '% × ' + C.exact(fin.vpv) + ' − ' + C.exact(fin.vinv) + ' = ' + C.exact(fin.vev) + '.'] : [],
        fin.hpv !== undefined ? ['Horizontal yearly profit at maturity = ' + C.exact(fin.hprofit) + ', reached in ' + fin.yrs + ' year' + (fin.yrs > 1 ? 's' : '') + '. Present value over 10 years = ' + C.exact(fin.hpv) + '. Risk-weighted = ' + Math.round(pH * 100) + '% × ' + C.exact(fin.hpv) + ' − ' + C.exact(fin.hinv) + ' = ' + C.exact(fin.hev) + '.'] : [],
        ['Risk-weighted values assume a failed move earns nothing and loses the investment. That is deliberately cautious.'])) : '') +
      '<p class="vc-src">Sources: <a href="#src-mck">McKinsey</a>, <a href="#src-tce">Williamson</a>, <a href="#src-bain">Bain</a>, <a href="#src-more">supporting research</a>. Weights are Soliton Power’s simplified judgement based on these frameworks.</p></details>' + C.warn;
    C.render(out, html);
  }
  C.init({ basic: basic, advanced: advanced });
})();
