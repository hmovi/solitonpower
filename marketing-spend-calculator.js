/* Marketing Spend Calculator. How much should a business spend on marketing, and on what?
   Frameworks: Kotler's four budgeting methods (percentage of sales, competitive parity / share of voice,
   objective-and-task, affordable); benchmarks from the Gartner CMO Spend Survey 2026 (7.8% of revenue),
   The CMO Survey 2026 (9.0%) and the US SBA guideline (7-8% for firms under $5M with 10-12% net margins);
   Binet & Field (IPA): 60/40 brand/activation for B2C, 46/54 for B2B, and about +0.5 share points a year
   per 10 points of excess share of voice; David Skok: LTV at least 3x CAC and CAC payback under 12 months.
   Industry starting points and adjustment factors are Soliton Power's rounded judgement, labelled as such. */
(function () {
  'use strict';
  var C = window.SPCalc;
  if (!C) return;
  var sel = C.sel, byId = C.byId, has = C.has, num = C.num;

  // Starting % of revenue for an established small or medium business growing steadily (our judgement,
  // informed by Gartner and CMO Survey sector reports and the SBA guideline). loc = usually sells locally.
  var IND = {
    cpg: { b: 10, loc: false, t: 'Consumer goods' },
    ecom: { b: 10, loc: false, t: 'Online store' },
    retail: { b: 6, loc: true, t: 'Shops and retail' },
    food: { b: 5, loc: true, t: 'Restaurants, cafés and bars' },
    travel: { b: 8, loc: false, t: 'Travel, tours and experiences' },
    pro: { b: 6, loc: true, t: 'Professional services' },
    saas: { b: 12, loc: false, t: 'Software and tech' },
    health: { b: 7, loc: true, t: 'Healthcare and wellness' },
    edu: { b: 10, loc: false, t: 'Education and training' },
    fin: { b: 7, loc: false, t: 'Financial services and insurance' },
    realestate: { b: 7, loc: true, t: 'Real estate' },
    trades: { b: 6, loc: true, t: 'Construction, trades and home services' },
    mfg: { b: 4, loc: false, t: 'Manufacturing and industrial' },
    trade: { b: 3.5, loc: false, t: 'Wholesale, import/export and logistics' },
    other: { b: 7.5, loc: false, t: 'Other' }
  };
  var SECTOR = { b2bp: { b2b: true, prod: true }, b2bs: { b2b: true, prod: false }, b2cp: { b2b: false, prod: true }, b2cs: { b2b: false, prod: false } };
  var STAGE = { launch: { m: 1.6, t: 'new business or launch' }, grow: { m: 1.2, t: 'growing fast' }, est: { m: 1, t: 'established' }, mature: { m: 0.85, t: 'mature market leader' } };
  var GOAL = { defend: { m: 0.8, esov: 0, g: 0, t: 'hold your position' }, steady: { m: 1, esov: 5, g: 8, t: 'grow steadily' }, fast: { m: 1.35, esov: 10, g: 25, t: 'grow fast' } };
  var COMP = { low: 0.9, med: 1, high: 1.15 };
  var REACH = { local: 0.9, regional: 1, national: 1.1, intl: 1.15 };
  var MKT = { shrink: 0.95, flat: 1, grow: 1.05 };
  function marginFactor(m) { return m < 0 ? 0.7 : m < 5 ? 0.85 : m < 10 ? 0.95 : m < 15 ? 1 : m < 25 ? 1.1 : 1.2; }

  // Channel mixes. B = brand building (long-term memory), A = sales activation (short-term response).
  // Weights are our starting suggestions; brand and activation rows are rescaled to the recommended split.
  var TPL = {
    local: ['Local businesses', [
      ['Google Business Profile, local SEO and reviews', 'A', 20], ['Search ads (Google, Bing)', 'A', 20], ['Social media: content and ads', 'B', 20],
      ['Website and helpful content', 'B', 10], ['Email, SMS and loyalty', 'A', 10], ['Referral and partner offers', 'A', 5], ['Local media, sponsorships and events', 'B', 15]]],
    ecom: ['Consumer products sold widely', [
      ['Paid social: brand video and creative', 'B', 20], ['Paid social: conversion ads', 'A', 15], ['Search and shopping ads', 'A', 20], ['SEO and content', 'B', 10],
      ['Email, SMS and retention', 'A', 12], ['Creators, influencers and PR', 'B', 13], ['Video, streaming TV, podcasts or outdoor', 'B', 10]]],
    b2csvc: ['Consumer services sold widely', [
      ['Search ads', 'A', 20], ['Paid social: brand', 'B', 12], ['Paid social: conversion', 'A', 10], ['SEO and content', 'B', 15],
      ['Email and CRM', 'A', 13], ['Partners, affiliates and referrals', 'A', 10], ['Video, creators and PR', 'B', 20]]],
    b2bsvc: ['Business services', [
      ['Website, SEO and expert content', 'B', 20], ['LinkedIn: content and ads', 'B', 15], ['Events, speaking and trade shows', 'B', 15], ['Search ads', 'A', 15],
      ['Email and CRM nurture', 'A', 15], ['Referral and partner programme', 'A', 10], ['Sales outreach support (data, tools)', 'A', 10]]],
    b2bprod: ['Business products', [
      ['Trade shows and industry events', 'B', 25], ['Website, SEO and technical content', 'B', 15], ['Industry media and LinkedIn', 'B', 10], ['Search ads', 'A', 15],
      ['Distributor and partner co-marketing', 'A', 10], ['Sales tools: catalogues, samples, demos', 'A', 15], ['Email and CRM', 'A', 10]]],
    saas: ['Software and tech', [
      ['SEO and content', 'B', 20], ['Paid search', 'A', 20], ['LinkedIn and paid social', 'B', 15], ['Free trial, onboarding and lifecycle email', 'A', 15],
      ['Webinars, events and community', 'B', 10], ['Partners, integrations and review sites', 'A', 10], ['Brand video and podcasts', 'B', 10]]]
  };
  function pickTpl(ind, sec, reach) {
    if (ind === 'saas') return 'saas';
    if (sec.b2b) return sec.prod ? 'b2bprod' : 'b2bsvc';
    if (reach === 'local') return 'local';
    return sec.prod ? 'ecom' : 'b2csvc';
  }
  // Where the money goes, by who does the work (our judgement; compare Gartner 2026: labour 24.5%, martech 19.4%).
  var TEAM = {
    diy: ['You and your staff', [['Paid media and placements', 55], ['Content and creative (photos, video, design)', 25], ['Tools and software', 15], ['Occasional outside help', 5]]],
    agency: ['Freelancers or an agency', [['Paid media and placements', 45], ['Agency or freelance fees', 25], ['Content and creative', 20], ['Tools and software', 10]]],
    inhouse: ['In-house marketing staff', [['Paid media and placements', 35], ['Marketing salaries', 35], ['Content and creative', 15], ['Tools and software', 15]]]
  };

  function money(n) { var a = Math.abs(n), s = a < 1000 ? 10 : a < 10000 ? 50 : a < 100000 ? 500 : a < 1000000 ? 1000 : 5000; var r = Math.round(n / s) * s; return (r < 0 ? '−' : '') + C.CUR + Math.abs(r).toLocaleString('en-US'); }
  function p1(x) { var r = Math.round(x * 10) / 10; return (r % 1 === 0 ? r.toFixed(0) : r.toFixed(1)) + '%'; }
  function half(x) { return Math.round(x * 2) / 2; }
  function rowBar(label, amount, share, note) {
    return '<div class="cx-bar"><div class="cx-bar-h"><span>' + label + '</span><b>' + amount + '</b></div><div class="cx-track"><i style="width:' + Math.round(C.clip(share, 0, 1) * 100) + '%"></i></div>' + (note ? '<small>' + note + '</small>' : '') + '</div>';
  }
  function tests(arr) { return '<ul class="cx-tests">' + arr.map(function (t) { return '<li class="' + t[0] + '">' + t[1] + '</li>'; }).join('') + '</ul>'; }

  function brandShare(sec, stage, reach) {
    var s = sec.b2b ? 0.46 : 0.60, notes = [(sec.b2b ? 'B2B: 46% brand, 54% activation' : 'B2C: 60% brand, 40% activation') + ' (Binet and Field)'];
    if (stage === 'launch') { s -= 0.10; notes.push('−10 points for a new business, which needs sales now (our judgement)'); }
    if (stage === 'mature') { s += 0.05; notes.push('+5 points for a mature leader protecting its position (our judgement)'); }
    if (reach === 'local' && !sec.b2b) { s -= 0.05; notes.push('−5 points for a local business, where more buyers search when ready (our judgement)'); }
    return { s: C.clip(s, 0.3, 0.7), notes: notes };
  }
  function channels(tplKey, bs, budget) {
    var rows = TPL[tplKey][1], wb = 0, wa = 0;
    rows.forEach(function (r) { if (r[1] === 'B') wb += r[2]; else wa += r[2]; });
    var list = rows.map(function (r) { var sh = r[1] === 'B' ? bs * r[2] / wb : (1 - bs) * r[2] / wa; return [r[0], r[1], sh]; });
    list.sort(function (a, b) { return b[2] - a[2]; });
    var max = list[0][2];
    return list.map(function (r) { return rowBar(r[0] + ' <small style="display:inline;opacity:.65">· ' + (r[1] === 'B' ? 'brand' : 'activation') + '</small>', money(budget * r[2]), r[2] / max, ''); }).join('');
  }
  function bench(o) {
    var ind = IND[o.ind] || IND.other, f = [], p = ind.b;
    f.push('Industry starting point (' + ind.t.toLowerCase() + '): ' + p1(ind.b) + ' of revenue.');
    var mul = [['Stage: ' + STAGE[o.stage].t, STAGE[o.stage].m], ['Goal: ' + GOAL[o.goal].t, GOAL[o.goal].m], ['Competition: ' + ({ low: 'low', med: 'medium', high: 'high' })[o.comp], COMP[o.comp]], ['Profit margin', o.mf]];
    if (o.reach) mul.push(['Reach: ' + o.reach, REACH[o.reach]]);
    if (o.mkt) mul.push(['Market: ' + (o.mkt === 'grow' ? 'growing' : o.mkt === 'shrink' ? 'shrinking' : 'flat'), MKT[o.mkt]]);
    mul.forEach(function (m) { p *= m[1]; f.push(m[0] + ': × ' + m[1].toFixed(2)); });
    var raw = p; p = C.clip(p, 1, 30);
    f.push('Result: ' + p1(raw) + (raw !== p ? ', limited to ' + p1(p) : '') + ' of revenue. Range: 80% to 120% of that.');
    return { p: p, lo: half(p * 0.8), hi: half(p * 1.2), f: f };
  }
  function benchLines(rev, pct) {
    var a = [['mid', 'Large-company average: 7.8% of revenue (Gartner CMO Spend Survey 2026). US marketing leaders: 9.0% (The CMO Survey 2026).']];
    if (rev > 0 && rev < 5000000) a.push([pct >= 6 && pct <= 10 ? 'ok' : 'mid', 'The US SBA’s long-standing guideline for businesses under $5 million in sales with 10% to 12% net margins: 7% to 8% of revenue. Your result: ' + p1(pct) + '.']);
    return a;
  }

  /* ---------- Basic ---------- */
  function basic() {
    var out = byId('b-result');
    if (!has('b-rev')) { out.hidden = true; return; }
    out.hidden = false;
    var rev = num('b-rev'), ind = sel('b-ind'), sec = SECTOR[sel('b-sector')] || SECTOR.b2cs, stage = sel('b-stage'), goal = sel('b-goal'), comp = sel('b-comp');
    var mSel = sel('b-margin'), mVal = { loss: -5, m0: 2.5, m5: 7.5, m10: 12.5, m15: 20, m25: 30 }[mSel];
    var mf = marginFactor(mVal);
    var b = bench({ ind: ind, stage: stage, goal: goal, comp: comp, mf: mf });
    var budget = rev * b.p / 100, reach = (IND[ind] || IND.other).loc ? 'local' : 'national';
    var bs = brandShare(sec, stage, reach), tpl = pickTpl(ind, sec, reach);
    var tl = benchLines(rev, b.p);
    if (mSel === 'loss') tl.push(['no', stage === 'launch' ? 'You are not yet profitable. A launch budget this size only makes sense if it is funded (savings, investors or a loan) and you track what each channel brings in.' : 'You are losing money. We have lowered the budget. Fix pricing and costs, and put the money first into the channels that bring sales quickly.']);
    else if (mSel === 'm0') tl.push(['mid', 'Your margin is thin. Grow the budget in steps and only keep what pays back.']);
    else tl.push(['ok', 'Your margin can support this budget.']);
    if (stage === 'launch') tl.push(['mid', 'New businesses often spend 12% to 20% of revenue at first because revenue is still small. Plan the budget in dollars you can afford, not only as a percentage.']);
    tl.push(['mid', 'Split the budget 70/20/10: about 70% on channels that already work, 20% on promising ones and 10% on experiments.']);
    var html = '<p class="vc-kicker">Recommended marketing budget</p><p class="vc-big">' + money(budget) + '<small style="font-size:.45em;font-weight:500"> a year</small></p>' +
      '<p class="vc-mid">About <b>' + p1(b.p) + '</b> of revenue, or ' + money(budget / 12) + ' a month. A sensible range is ' + p1(b.lo) + ' to ' + p1(b.hi) + ' (' + money(rev * b.lo / 100) + ' to ' + money(rev * b.hi / 100) + ').</p>' +
      '<div class="cx-two">' +
      '<div class="cx-opt best"><h4>Brand building</h4><b class="big">' + Math.round(bs.s * 100) + '%</b><div class="cx-track"><i style="width:' + Math.round(bs.s * 100) + '%"></i></div><small>' + money(budget * bs.s) + ' a year. Makes people remember you before they need you.</small></div>' +
      '<div class="cx-opt"><h4>Sales activation</h4><b class="big">' + Math.round((1 - bs.s) * 100) + '%</b><div class="cx-track"><i style="width:' + Math.round((1 - bs.s) * 100) + '%"></i></div><small>' + money(budget * (1 - bs.s)) + ' a year. Turns people who are ready to buy into customers.</small></div></div>' +
      '<p class="vc-kicker" style="margin-top:.4rem">Where to spend it: ' + TPL[tpl][0].toLowerCase() + '</p>' + channels(tpl, bs.s, budget) + tests(tl) +
      '<details class="vc-how"><summary>Show the calculation</summary>' + C.li(b.f.concat([
        'Yearly budget = ' + C.exact(rev) + ' × ' + p1(b.p) + ' = ' + C.exact(budget) + '.',
        'Brand and activation split: ' + bs.notes.join('; ') + '. Result: ' + Math.round(bs.s * 100) + '/' + Math.round((1 - bs.s) * 100) + '.',
        'Channels: a starting mix for ' + TPL[tpl][0].toLowerCase() + ', with brand channels scaled to ' + Math.round(bs.s * 100) + '% and activation channels to ' + Math.round((1 - bs.s) * 100) + '%. Amounts include the creative and tools for each channel.'
      ])) + '<p class="vc-src">Sources: <a href="#src-bench">Gartner, The CMO Survey and the SBA</a>, <a href="#src-bf">Binet and Field</a>. Industry starting points and adjustment factors are Soliton Power’s rounded judgement. The advanced version adds your customer numbers and competitors.</p></details>' + C.warn;
    C.render(out, html);
  }

  /* ---------- Advanced ---------- */
  function advanced() {
    var out = byId('a-result');
    if (!has('a-rev')) { out.hidden = true; return; }
    out.hidden = false;
    var rev = num('a-rev'), ind = sel('a-ind'), sec = SECTOR[sel('a-sector')] || SECTOR.b2cs, stage = sel('a-stage'), goal = sel('a-goal'), comp = sel('a-comp');
    var reach = sel('a-reach'), mkt = sel('a-mkt'), econ = sel('a-econ'), team = sel('a-team');
    var netKnown = has('a-net'), net = num('a-net'), gm = has('a-gm') ? C.clip(num('a-gm'), 1, 100) : 0;
    var cur = has('a-cur') ? num('a-cur') : 0, curPct = rev > 0 ? cur / rev * 100 : 0;
    var b = bench({ ind: ind, stage: stage, goal: goal, comp: comp, mf: netKnown ? marginFactor(net) : 1, reach: reach, mkt: mkt });
    if (!netKnown) b.f.splice(b.f.length - 1, 0, 'No net margin entered, so no margin adjustment.');

    // Objective-and-task (Kotler): budget = customers needed × cost to win one
    var cr = has('a-custrev') ? num('a-custrev') : 0, cac = 0, cacSrc = '';
    if (has('a-cac')) { cac = num('a-cac'); cacSrc = 'your figure'; }
    else if (cur > 0 && num('a-new') > 0) { cac = cur / num('a-new'); cacSrc = 'last year’s marketing ÷ new customers'; }
    var g = has('a-growth') ? num('a-growth') : GOAL[goal].g, churn = has('a-churn') ? C.clip(num('a-churn'), 0, 100) : 10;
    var obj = null;
    if (cr > 0 && cac > 0) {
      var revWin = rev * Math.max(0, g + churn) / 100, n = revWin / cr, ob = n * cac;
      obj = { budget: ob, p: ob / rev * 100, n: n, revWin: revWin };
    }
    // Unit economics (Skok)
    var ue = null, life = has('a-life') ? Math.max(0.25, num('a-life')) : 0;
    if (cr > 0 && cac > 0 && gm > 0) {
      var gp = cr * gm / 100;
      ue = { gp: gp, ltv: life ? gp * life : 0, pay: cac / (gp / 12) };
      ue.ratio = ue.ltv ? ue.ltv / cac : 0;
    }
    // Share of voice (Binet and Field)
    var sov = null;
    if (has('a-som') && has('a-compspend')) {
      var som = C.clip(num('a-som'), 0.1, 90), cs = num('a-compspend'), es = GOAL[goal].esov, t = C.clip((som + es) / 100, 0.001, 0.8);
      var sb = cs > 0 ? t * cs / (1 - t) : 0;
      sov = { som: som, cs: cs, es: es, t: t, budget: sb, p: sb / rev * 100 };
      if (cur > 0 && cs > 0) { sov.now = cur / (cur + cs) * 100; sov.esNow = sov.now - som; sov.gain = sov.esNow / 10 * 0.5; }
    }
    // Blend
    var parts = [[b.p, 0.4, 'benchmark']];
    if (obj) parts.push([C.clip(obj.p, 0.5, 40), 0.4, 'objective-and-task']);
    if (sov && sov.budget > 0) parts.push([C.clip(sov.p, 0.5, 40), 0.2, 'share of voice']);
    var sw = 0, sp = 0; parts.forEach(function (x) { sp += x[0] * x[1]; sw += x[1]; });
    var rec = sp / sw, recRaw = rec;
    // Affordability: keep at least a 2% net margin after the new budget (except a funded launch)
    var afford = null, after = null;
    if (netKnown) {
      afford = net + curPct - 2;
      after = net + curPct - rec;
      if (after < 2 && stage !== 'launch' && afford >= 1) rec = Math.min(rec, afford);
    }
    var budget = rev * rec / 100, lo = rec * 0.85, hi = rec * 1.15;
    var bs = brandShare(sec, stage, reach), tpl = pickTpl(ind, sec, reach);

    // Verdict
    var v;
    if (ue && ue.ratio && ue.ratio < 1) v = ['Fix the economics before you spend more', 'Each new customer brings in less gross profit over their lifetime than it costs to win them. Spending more would lose more. Raise prices or margins, keep customers longer, or find cheaper channels first.'];
    else if (netKnown && afford < 1 && stage !== 'launch') v = ['Fix profitability first', 'Your margin leaves almost no room for marketing. Keep spending only on what clearly pays back, and work on pricing and costs.'];
    else if (cur > 0 && cur < budget * 0.8) v = ['You are likely underspending', 'Your current budget of ' + money(cur) + ' (' + p1(curPct) + ' of revenue) is below what the evidence suggests for your goals. Increase it in steps and track the results.'];
    else if (cur > 0 && cur > budget * 1.25) v = ['You may be overspending', 'Your current budget of ' + money(cur) + ' (' + p1(curPct) + ') is well above what the evidence suggests. Check which channels pay back before cutting, and cut the weakest first.'];
    else if (cur > 0) v = ['Your budget is about right', 'Your current budget of ' + money(cur) + ' is in line with the evidence. Focus on the mix and on improving what each dollar returns.'];
    else v = ['Your recommended budget', 'Based on ' + parts.map(function (x) { return x[2]; }).join(', ') + (parts.length > 1 ? ', blended.' : '. Add your customer numbers and competitors for a sharper result.')];
    if (rec < recRaw - 0.05) v[1] += ' We have limited it to ' + p1(rec) + ' so that you keep a small profit. The evidence-based level is ' + p1(recRaw) + ': grow towards it as results come in.';

    var tl = benchLines(rev, rec);
    if (netKnown) tl.push([after >= 5 ? 'ok' : after >= 2 ? 'mid' : 'no', 'Affordability: at this budget your net margin would be about ' + p1(net + curPct - rec) + (stage === 'launch' && after < 0 ? '. That is normal for a funded launch, but make sure the funding covers it.' : '.')]);
    if (ue) {
      if (ue.ratio) tl.push([ue.ratio >= 3 ? 'ok' : ue.ratio >= 1 ? 'mid' : 'no', 'Lifetime value to acquisition cost: ' + ue.ratio.toFixed(1) + ' to 1. David Skok’s rule of thumb is at least 3 to 1. The most you should pay to win a customer is about ' + money(ue.ltv / 3) + '.' + (ue.ratio > 5 ? ' A ratio this high often means you could spend more to win customers faster.' : '')]);
      tl.push([ue.pay <= 12 ? 'ok' : ue.pay <= 24 ? 'mid' : 'no', 'Payback: about ' + Math.round(ue.pay) + ' months of gross profit to earn back the cost of a new customer. Under 12 months is healthy.']);
    }
    if (sov) {
      if (sov.esNow !== undefined) tl.push([sov.esNow >= 0 ? 'ok' : 'no', 'Your share of voice today is about ' + p1(sov.now) + ' against a market share of ' + p1(sov.som) + '. Binet and Field’s rule of thumb: every 10 points of excess share of voice adds about 0.5 points of market share a year, so expect about ' + (sov.gain >= 0 ? '+' : '−') + Math.abs(sov.gain).toFixed(1) + ' points a year.']);
      tl.push(['mid', 'To ' + GOAL[goal].t + ', aim for a share of voice of about ' + p1(sov.t * 100) + ' (market share' + (sov.es ? ' + ' + sov.es + ' points' : '') + '): about ' + money(sov.budget) + ' a year. Market leaders usually get more growth from extra share of voice than smaller challengers.']);
    }
    if (econ === 'down') tl.push(['mid', 'In a downturn, rivals often cut, so each dollar buys more share of voice. IPA and McGraw-Hill research found that brands that kept spending gained share and recovered faster. Cut only what does not pay back.']);
    if (sec.b2b) tl.push(['mid', 'In B2B, only a small share of buyers is ready to buy at any time (about 5% a quarter, Ehrenberg-Bass). Brand building reaches the rest before they need you.']);
    tl.push(['mid', 'Split each channel budget 70/20/10: 70% proven, 20% promising, 10% experiments. Test new channels small before you scale them.']);

    var tm = TEAM[team] || TEAM.agency;
    var cats = tm[1].map(function (c) { return rowBar(c[0], money(budget * c[1] / 100), c[1] / tm[1][0][1], ''); }).join('');
    var mb = function (label, val, sub) { return '<div><small>' + label + '</small><b>' + val + '</b><span>' + sub + '</span></div>'; };
    var html = '<p class="vc-kicker">Our read</p><p class="vc-big cx-verdict">' + v[0] + '</p><p class="vc-mid">' + v[1] + '</p>' +
      '<p class="vc-big">' + money(budget) + '<small style="font-size:.45em;font-weight:500"> a year</small></p>' +
      '<p class="vc-mid">About <b>' + p1(rec) + '</b> of revenue, or ' + money(budget / 12) + ' a month. Range: ' + money(rev * lo / 100) + ' to ' + money(rev * hi / 100) + '.</p>' +
      '<div class="vc-methods">' + mb('Benchmark', p1(b.p), money(rev * b.p / 100) + ' · industry and situation') +
      mb('Objective and task', obj ? p1(obj.p) : 'n/a', obj ? money(obj.budget) + ' · ' + Math.round(obj.n).toLocaleString('en-US') + ' new customers' : 'Add step 3 to see this') +
      mb('Share of voice', sov && sov.budget ? p1(sov.p) : 'n/a', sov && sov.budget ? money(sov.budget) + ' · ' + p1(sov.t * 100) + ' of market spend' : 'Add step 4 to see this') + '</div>' +
      '<div class="cx-two">' +
      '<div class="cx-opt best"><h4>Brand building</h4><b class="big">' + Math.round(bs.s * 100) + '%</b><div class="cx-track"><i style="width:' + Math.round(bs.s * 100) + '%"></i></div><small>' + money(budget * bs.s) + ' a year</small></div>' +
      '<div class="cx-opt"><h4>Sales activation</h4><b class="big">' + Math.round((1 - bs.s) * 100) + '%</b><div class="cx-track"><i style="width:' + Math.round((1 - bs.s) * 100) + '%"></i></div><small>' + money(budget * (1 - bs.s)) + ' a year</small></div></div>' +
      '<p class="vc-kicker" style="margin-top:.4rem">By channel: ' + TPL[tpl][0].toLowerCase() + '</p>' + channels(tpl, bs.s, budget) +
      '<p class="vc-kicker" style="margin-top:.4rem">By type of cost: ' + tm[0].toLowerCase() + '</p>' + cats + tests(tl) +
      '<details class="vc-how"><summary>Show the calculation</summary>' +
      '<h4>1. Benchmark (percentage of revenue)</h4>' + C.li(b.f) +
      '<h4>2. Objective and task</h4>' + C.li(obj ? [
        'Revenue to win = ' + C.exact(rev) + ' × (growth ' + p1(g) + (has('a-growth') ? '' : ', assumed from your goal') + ' + revenue lost each year ' + p1(churn) + (has('a-churn') ? '' : ', assumed') + ') = ' + C.exact(obj.revWin) + '.',
        'New customers needed = ' + C.exact(obj.revWin) + ' ÷ ' + C.exact(cr) + ' a customer = ' + Math.round(obj.n).toLocaleString('en-US') + '.',
        'Cost to win a customer = ' + C.exact(cac) + ' (' + cacSrc + '). Budget = ' + Math.round(obj.n).toLocaleString('en-US') + ' × ' + C.exact(cac) + ' = ' + C.exact(obj.budget) + ' (' + p1(obj.p) + ').',
        'This assumes your cost per customer stays the same as you spend more. In practice it usually rises.'] : ['Not calculated: add the yearly revenue per customer and either your cost to win a customer or last year’s spend and new customers.']) +
      (ue ? '<h4>3. Unit economics</h4>' + C.li([
        'Gross profit per customer per year = ' + C.exact(cr) + ' × ' + p1(gm) + ' = ' + C.exact(ue.gp) + '.',
        ue.ltv ? 'Lifetime value = ' + C.exact(ue.gp) + ' × ' + life + ' years = ' + C.exact(ue.ltv) + '. LTV ÷ CAC = ' + ue.ratio.toFixed(1) + '.' : 'Add how many years customers stay to see lifetime value.',
        'Payback = ' + C.exact(cac) + ' ÷ (' + C.exact(ue.gp) + ' ÷ 12) = ' + Math.round(ue.pay) + ' months.']) : '') +
      '<h4>' + (ue ? '4' : '3') + '. Share of voice</h4>' + C.li(sov && sov.budget ? [
        'Target share of voice = market share ' + p1(sov.som) + ' + ' + sov.es + ' points = ' + p1(sov.t * 100) + '.',
        'Budget = target × competitors’ spend ÷ (1 − target) = ' + (sov.t).toFixed(3) + ' × ' + C.exact(sov.cs) + ' ÷ ' + (1 - sov.t).toFixed(3) + ' = ' + C.exact(sov.budget) + '.',
        'Expected effect: about +0.5 market share points a year for every 10 points of excess share of voice (Binet and Field, IPA).'] : ['Not calculated: add your market share and competitors’ combined marketing spend.']) +
      '<h4>' + (ue ? '5' : '4') + '. Blend and limits</h4>' + C.li([
        'Weights: benchmark 40%' + (obj ? ', objective and task 40%' : '') + (sov && sov.budget ? ', share of voice 20%' : '') + ', rescaled to the methods you completed. Each method is limited to 0.5% to 40% of revenue. Blended result: ' + p1(recRaw) + '.',
        netKnown ? 'Affordable level = net margin ' + p1(net) + ' + current marketing ' + p1(curPct) + ' − 2% minimum profit = ' + p1(afford) + '. ' + (rec < recRaw - 0.05 ? 'Budget limited to this level.' : 'No limit needed.') : 'No net margin entered, so no affordability check.',
        'Brand and activation: ' + bs.notes.join('; ') + '.',
        'Cost types: our starting split for work done by ' + tm[0].toLowerCase() + '. For comparison, Gartner’s 2026 survey of large companies found labour at 24.5% and marketing technology at 19.4% of budgets.']) +
      '<p class="vc-src">Sources: <a href="#src-bench">Gartner, The CMO Survey, SBA</a>, <a href="#src-bf">Binet and Field</a>, <a href="#src-ue">Kotler and Skok</a>, <a href="#src-more">supporting research</a>. Industry starting points, adjustment factors, channel and cost splits are Soliton Power’s judgement based on these sources.</p></details>' + C.warn;
    C.render(out, html);
  }
  C.init({ basic: basic, advanced: advanced });
})();
