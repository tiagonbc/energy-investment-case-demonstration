// Energy Investment Case Studio - app shell, pages, thesis page and board deck. No dependencies.
import * as E from './engine.js';
import * as K from './charts.js';
const { f, C, esc } = K;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem('eics.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('eics.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const params = new URLSearchParams(location.search);

// ---------- companies this showcase is prepared for (set with ?co=) ----------
export const COMPANIES = {
  estorage: { name: 'e-STORAGE', role: 'Senior Financial Analyst', case: 'storage',
    note: 'The posting asks for cost, cash-flow and tax models behind storage bids, and for pricing models. The battery case builds those for a 250 MW project under Ontario rules: capex and cell-cost risk, the 30% tax credit, an IESO capacity contract plus day-ahead arbitrage, debt sized on cover, and the bid floor capacity price. At EDP I managed an R&D project on solar plus battery storage, and my 2014 thesis named storage as the next piece of work.' },
  peakpower: { name: 'Peak Power', role: 'Associate, Strategic Finance', case: 'dr',
    note: 'The role builds project-finance models and due diligence for distributed-energy projects and the IRR materials the board decides on. The demand-response case models it under Ontario rules: the IESO Capacity Auction, Class A peak management under the ICI, customer churn and performance. That was my job at EDP Solar: the business plan the Executive Board approved in 2016, with IRR and NPV against the cost of equity, sensitivities and a 52-risk register.' },
  cib: { name: 'Canada Infrastructure Bank', role: 'Analyst, Investments', case: 'nuclear',
    note: 'The role builds project-finance and valuation models, runs due diligence and writes investment memos for clean infrastructure. The SMR case asks the question a public lender faces: what price and cost-overrun sharing make a first-of-a-kind project financeable, and what do lenders see in a bad year.' },
  atkinsrealis: { name: 'AtkinsRéalis', role: 'Intermediate Cost Analyst (Nuclear)', case: 'nuclear',
    note: 'The role builds cost and economic models for new nuclear projects, with lifecycle costing and scenarios. The SMR case does exactly that: overrun and delay as probability curves, their effect on the cost of power, and the price the project needs.' },
  recurrent: { name: 'Recurrent Energy', role: 'Portfolio Manager, Finance', case: 'solar',
    note: 'The role tracks construction finance, budget against actual and lender covenants. The model sizes debt on cash-flow cover, tracks debt cover year by year, and shows how often a bad year breaches the lock-up level. I run the same discipline as Financial Director of a real-estate developer.' },
  northland: { name: 'Northland Power', role: 'Analyst', case: 'wind',
    note: 'Northland builds and runs wind, solar and storage. I traded a $2B bilateral power book at EDP and studied wind and solar economics in my thesis; the wind case shows how resource, turbine cost and merchant prices move the return.' },
  potentia: { name: 'Potentia Renewables', role: 'Project Manager, Development & Origination', case: 'wind',
    note: 'The role prices PPA and offtake bids and feeds the financial model. The bid floor in this app is the lowest contract price that still earns the equity hurdle, the number a development team needs before it bids.' },
  desjardins: { name: 'Desjardins Capital Markets', role: 'Analyst, Infrastructure & Energy Transition', case: 'wind',
    note: 'The role builds project-finance models and credit applications for energy-transition borrowers. The model sizes debt the way lenders do, on cash-flow cover, and the simulation shows the debt cover in a 1-in-10 bad year.' },
};
const company = COMPANIES[params.get('co')] || null;

// ---------- design options ----------
const LOOKS = {
  original: { label: 'Original', pal: { blue: '#2a6fc0', orange: '#d4652a', teal: '#1f9e78' } },
  modern: { label: 'Modern dashboard', pal: { blue: '#4f5bd5', orange: '#d9672e', teal: '#16a085' } },
  excel: { label: 'Excel workbook', pal: { blue: '#4472c4', orange: '#e0701f', teal: '#2e9e8f' } },
  bench: { label: 'Benchmarked IC memo', pal: { blue: '#2f6aa3', orange: '#c8742a', teal: '#3a9b7d' } },
};
const state = { look: 'bench', out: 'irrE', spiderOn: 'cf', hx: 'cf', hy: 'overrun', cf: 'U', matrix: 'inherent', riskSel: null, slide: 0, manual: null, seen: new Set(store.get('seen', [])), vote: store.get('vote', null) };
const lookQ = params.get('look'); const lookS = store.get('look', 'bench');
state.look = LOOKS[lookQ] ? lookQ : LOOKS[lookS] ? lookS : 'bench';
function applyLook(l) { state.look = l; store.set('look', l); document.documentElement.dataset.look = l; Object.assign(C, LOOKS[l].pal); }
applyLook(state.look);

// ---------- case ----------
const caseQ = params.get('case');
state.case = E.CASES[caseQ] ? caseQ : company ? company.case : (E.CASES[store.get('case', 'solar')] ? store.get('case', 'solar') : 'solar');
const ORIGINAL = {};
for (const k of Object.keys(E.CASES)) ORIGINAL[k] = E.CASES[k].inputs.map(i => JSON.parse(JSON.stringify(i.d)));
function loadCase(k) {
  state.case = k; store.set('case', k);
  const saved = store.get('dists.' + k, null);
  E.CASES[k].inputs.forEach((i, n) => { i.d = saved && saved[n] && saved[n].type === i.d.type ? saved[n] : JSON.parse(JSON.stringify(ORIGINAL[k][n])); });
  E.setCase(k);
  state.lv = { ...E.defaultLevers(k), ...store.get('levers.' + k, {}) };
  state.manual = null; state.spiderOn = 'cf'; state.hx = 'cf'; state.hy = 'overrun';
}
loadCase(state.case);
const saveLevers = () => store.set('levers.' + state.case, state.lv);
const saveDists = () => store.set('dists.' + state.case, E.INPUTS.map(i => i.d));
const CS = () => E.CASE;
const submitted = lv => ({ ...lv, gmp: false, ...(CS().sub || {}) });
const recommended = lv => ({ ...lv, ...CS().rec, contract: true, ltc: Math.min(lv.ltc, CS().P.maxLtc), ppa: Math.max(lv.ppa, CS().rec.ppa || 0) });

const cache = new Map();
const ckey = (lv, tag) => state.case + tag + JSON.stringify([lv, E.INPUTS.map(i => i.d)]);
function memo(tag, lv, fn) { const k = ckey(lv, tag); if (!cache.has(k)) { if (cache.size > 60) cache.clear(); cache.set(k, fn()); } return cache.get(k); }
const sim = lv => memo('sim', lv, () => E.simulate(lv));
const det = lv => memo('det', lv, () => E.model(E.baseOf(lv), lv, true));
const stats = (lv, k) => memo('st' + k, lv, () => E.summary(sim(lv)[k]));
const decide = lv => memo('dec', lv, () => E.decision(sim(lv), lv));
const pLoss = lv => memo('pl', lv, () => E.probBelow(sim(lv).npvU, 0));
const bid = lv => memo('bid', lv, () => E.bidFloor(lv));
const inputBy = k => E.INPUTS.find(i => i.key === k);
const fmtV = (kind, v) => kind === 'mwh' ? '$' + Math.round(v) + '/MWh' : kind === 'mwbd' ? '$' + Math.round(v) + '/MW-bd' : kind === 'mwd' ? '$' + Math.round(v) + '/MW-day' : K.fmtBy(kind, v);
const CAP = () => E.CASE.P.mode === 'capacity';
const pu = v => '$' + Math.round(v) + (E.CASE.P.priceUnit || '/MWh');
const cu = v => '$' + Math.round(v) + (E.CASE.P.costUnit || '/MWh');
const perKw = v => '$' + Math.round(v / E.CASE.P.mw / 1000).toLocaleString('en-CA');
const costLabel = () => E.CASE.P.costLabel || 'Cost of power (LCOE)';
const priceLabel = () => E.CASE.P.priceLabel || 'Contract price';
const revPerKw = m => m.revYear / (E.CASE.P.mw * 1000);
const costBench = (m, lv) => CAP() ? revPerKw(m) : lv.ppa;
const costBenchLabel = (m, lv) => CAP() ? 'revenue ' + cu(revPerKw(m)) : 'contract ' + pu(lv.ppa);
const fmtIn = k => v => fmtV(inputBy(k).fmt, v);
const gwh = v => (v / 1000).toLocaleString('en-CA', { maximumFractionDigits: 0 }) + ' GWh';
function cdfOf(d, v) {
  if (d.type === 'normal') return E.normCdf((v - d.mean) / d.sd);
  if (d.type === 'tri') { const { min: a, mode: c, max: b } = d; if (v <= a) return 0; if (v <= c) return (v - a) ** 2 / ((b - a) * (c - a)); if (v < b) return 1 - (b - v) ** 2 / ((b - a) * (b - c)); return 1; }
  return 0;
}

// ---------- case narratives (hypothetical projects; public facts cited) ----------
const TEXT = {
  solar: {
    q: 'Should we build Project Sunfield, a 100 MW solar farm in Ontario?',
    idea: 'Build a <b>100 MWac single-axis tracking solar farm</b> on leased farmland in southwestern Ontario, bid into the province\'s long-term procurement for a <b>20-year contract</b>, and run it for 30 years. Construction takes one year; commercial operation is planned for January 2028.',
    thesis: ['<b>Contracted revenue:</b> a 20-year price covers the debt; the merchant tail is upside.', '<b>Federal support:</b> a 30% investment tax credit and accelerated tax depreciation cut the net cost by about a third.', '<b>Short build:</b> one construction season, so less exposure to cost and rate surprises.'],
    facts: [['75%', 'growth in Ontario electricity demand forecast by 2050', 'IESO Annual Planning Outlook, 2024'], ['30%', 'federal Clean Technology investment tax credit for solar, wind and storage', 'Government of Canada, Budget 2023'], ['~20 yrs', 'typical term of IESO long-term contracts for new resources', 'IESO LT procurements'], ['11.4%', 'IRR of a 1 MW solar system in my 2014 thesis, with incentives; 4.7% without', 'Costa (2014), UFMG / Howard University']],
    pipeline: [['Project Sunfield: 100 MW solar farm', 'Develop and own', '~$165M', 'Advance to full model', 'good', 'Contracted, short build, strong tax support. Returns depend on resource and build cost, which the risk work tests.'], ['Co-located battery, 50 MW / 200 MWh', 'Add-on', '~$90M', 'Study next', 'good', 'Storage shifts solar output into peak hours; my thesis named it as the next piece of work.'], ['Rooftop portfolio for industrial customers', 'Behind the meter', '~$25M', 'Hold', 'warn', 'Net-metering economics like my thesis case; small tickets and credit risk on each customer.'], ['Acquire an operating hydro portfolio', 'M&A', '~$300M', 'Decline at asking price', 'bad', 'Good assets, but the asking yield is below the cost of capital.']],
    risks: [
      ['Resource below forecast', 'Resource', 'Head of energy assessment', 3, 4, 2, 3, x => ({ ...x, cf: Math.max(0.12, x.cf - 0.015) }), 'Output 1.5 points of capacity factor below the P50 study.', 'Two independent resource studies; size debt on P90 output; track monthly against the P50.'],
      ['Construction cost overrun', 'Build', 'Construction manager', 4, 3, 2, 2, x => ({ ...x, overrun: 0.15 }), 'Modules, trackers or tariffs push capex 15% over budget.', 'Fixed-price EPC contract with liquidated damages; lock module supply at financial close.'],
      ['Interconnection or permit delay', 'Build', 'Development lead', 3, 3, 2, 2, x => ({ ...x, delay: 6 }), 'Commercial operation slips six months.', 'Connection agreement signed before close; contract milestone buffers; float in the schedule.'],
      ['Low merchant prices after the contract', 'Market', 'Commercial lead', 3, 2, 3, 2, x => ({ ...x, merchant: 40 }), 'Power sells at $40/MWh after year 20.', 'Value the project on the contract alone; treat the tail as upside; recontract or repower.'],
      ['Higher operating costs', 'Operations', 'Asset manager', 3, 2, 2, 1, x => ({ ...x, omx: 1.2 }), 'O&M runs 20% over plan.', 'Long-term service agreement with availability guarantees; benchmark across the fleet.'],
      ['Higher interest rates at close', 'Capital', 'Treasury', 3, 2, 2, 1, x => ({ ...x, rate: x.rate + 0.015 }), 'Debt prices 1.5 points higher.', 'Hedge the rate from bid to close; size debt on cover, not on cost.'],
      ['Investment tax credit not available in full', 'Policy', 'Tax', 2, 4, 1, 3, null, 'Eligibility rules (labour conditions) are not met, and the 30% credit falls to 20%.', 'Meet the labour requirements from day one; tax counsel sign-off before close.'],
      ['Community and Indigenous partnership', 'Social', 'Development lead', 2, 4, 1, 3, null, 'Weak local support delays permits or costs points in the procurement.', 'Partnership with local First Nations from the start; community benefit agreement.'],
    ],
    swot: { S: ['Contracted 20-year revenue', 'Short, simple build', '30% tax credit cuts net cost'], W: ['Output depends on weather', 'Low merchant value of midday power', 'Thin margin over the bid floor'], O: ['Add storage to sell into the evening peak', 'Repower after year 25', 'Further procurement windows as demand grows'], T: ['Module tariffs and supply chain', 'Curtailment as solar grows', 'Rule changes to the tax credit'] },
  },
  wind: {
    q: 'Should we build Project Northwind, a 150 MW wind farm in Ontario?',
    idea: 'Build a <b>150 MW onshore wind farm</b> of about 25 turbines in Ontario, bid into the province\'s long-term procurement for a <b>20-year contract</b>, and run it for 30 years. Construction takes two years; commercial operation is planned for January 2029.',
    thesis: ['<b>Strong capacity factor:</b> wind produces day and night, and more in winter, when Ontario demand rises.', '<b>Contracted revenue</b> covers the debt; the merchant tail is upside.', '<b>Federal support:</b> 30% investment tax credit plus accelerated depreciation.'],
    facts: [['75%', 'growth in Ontario electricity demand forecast by 2050', 'IESO Annual Planning Outlook, 2024'], ['30%', 'federal Clean Technology investment tax credit for wind', 'Government of Canada, Budget 2023'], ['~20 yrs', 'typical term of IESO long-term contracts for new resources', 'IESO LT procurements'], ['9.3%', 'IRR of a 100 kW wind turbine in my 2014 thesis, with incentives; negative without', 'Costa (2014), UFMG / Howard University']],
    pipeline: [['Project Northwind: 150 MW wind farm', 'Develop and own', '~$390M', 'Advance to full model', 'good', 'Contracted, good resource, strong tax support. Turbine cost and wind speed decide it.'], ['Repower an older wind farm', 'Brownfield', '~$120M', 'Study next', 'good', 'Existing connection and community; new turbines lift output.'], ['Wind plus battery hybrid', 'Add-on', '~$80M', 'Hold', 'warn', 'Needs a capacity contract to pay.'], ['Offshore wind option', 'Greenfield', '>$2B', 'Decline', 'bad', 'Ontario has a moratorium on offshore wind in the Great Lakes.']],
    risks: [
      ['Wind resource below forecast', 'Resource', 'Head of energy assessment', 3, 4, 2, 3, x => ({ ...x, cf: Math.max(0.2, x.cf - 0.03) }), 'Capacity factor three points below the P50 study.', 'Met masts and lidar for two years; size debt on P90; insurance for low-wind years.'],
      ['Turbine and civil cost overrun', 'Build', 'Construction manager', 4, 4, 2, 2, x => ({ ...x, overrun: 0.18 }), 'Turbines, cranes and roads push capex 18% over budget.', 'Fixed-price turbine supply and EPC; currency hedge on turbine payments.'],
      ['Permit or community delay', 'Build', 'Development lead', 3, 3, 2, 2, x => ({ ...x, delay: 12 }), 'Commercial operation slips twelve months.', 'Municipal support resolutions and Indigenous partnership before the bid.'],
      ['Major component failures', 'Operations', 'Asset manager', 3, 3, 2, 2, x => ({ ...x, omx: 1.25 }), 'Gearbox and blade repairs lift O&M 25%.', 'Full-scope service agreement with availability guarantee; spare-parts pool.'],
      ['Low merchant prices after the contract', 'Market', 'Commercial lead', 3, 2, 3, 2, x => ({ ...x, merchant: 40 }), 'Power sells at $40/MWh after year 20.', 'Value on the contract; repowering option at year 20–25.'],
      ['Higher interest rates at close', 'Capital', 'Treasury', 3, 2, 2, 1, x => ({ ...x, rate: x.rate + 0.015 }), 'Debt prices 1.5 points higher.', 'Rate hedge from bid to close.'],
      ['Icing and curtailment', 'Operations', 'Asset manager', 3, 2, 2, 1, x => ({ ...x, cf: x.cf - 0.01 }), 'Winter icing and grid curtailment cost one point of capacity factor.', 'Blade heating on exposed turbines; curtailment compensation terms in the contract.'],
      ['Investment tax credit not available in full', 'Policy', 'Tax', 2, 4, 1, 3, null, 'Labour conditions not met; the credit falls from 30% to 20%.', 'Meet the labour requirements from day one; tax counsel sign-off.'],
    ],
    swot: { S: ['Day-and-night, winter-heavy output', 'Contracted 20-year revenue', '30% tax credit'], W: ['Long, complex permitting', 'Turbine supply concentrated in few makers', 'Higher O&M than solar'], O: ['Repower existing sites', 'Hybrid with storage', 'Corporate PPAs with data centres'], T: ['Community opposition', 'Turbine price inflation', 'Curtailment as the grid fills'] },
  },
  storage: {
    q: 'Should we build Project Keystone, a 250 MW / 1,000 MWh battery in Ontario?',
    idea: 'Build a <b>4-hour, 250 MW battery</b> on a substation site in Ontario and bid it into the province\'s long-term capacity procurement for a <b>20-year capacity contract</b>, paid per MW per business day. Under the contract it must offer into the IESO market every day; it keeps a share of the energy-market margin from charging low and discharging high in the day-ahead and real-time markets that Market Renewal introduced in 2025.',
    thesis: ['<b>Contracted capacity revenue</b> covers the debt; arbitrage in the new day-ahead market is upside.', '<b>Federal support:</b> stationary storage qualifies for the 30% Clean Technology investment tax credit.', '<b>System need:</b> demand growth and more wind and solar raise the value of 4-hour capacity at the evening peak.'],
    facts: [['May 2025', 'IESO Market Renewal went live: a day-ahead market and locational prices, which set battery arbitrage', 'IESO, 2025'], ['~2 GW', 'of new battery storage contracted through IESO\'s 2023–24 long-term procurements', 'IESO procurement results'], ['250 MW', 'Oneida Energy Storage, one of Canada\'s largest batteries, built with Six Nations of the Grand River', 'Project partners, 2025'], ['30%', 'federal Clean Technology investment tax credit, which covers stationary storage', 'Government of Canada']],
    pipeline: [['Project Keystone: 250 MW / 1,000 MWh battery', 'Develop and own', '~$425M', 'Advance to full model', 'good', 'Contracted capacity, tax credit, fast build; returns depend on cost, availability and the arbitrage share.'], ['Battery co-located at an existing solar farm', 'Add-on', '~$90M', 'Study next', 'good', 'Shares the connection; shifts solar output into the evening peak.'], ['Behind-the-meter batteries for Class A customers', 'Customer-sited', '~$30M', 'Study', 'warn', 'Earns Global Adjustment savings by cutting the five peak hours; credit risk on each customer.'], ['Merchant battery with no contract', 'Merchant', '~$425M', 'Decline', 'bad', 'Arbitrage alone does not cover the cost of capital after Market Renewal.']],
    risks: [
      ['Cell and transformer cost overrun', 'Build', 'Construction manager', 4, 3, 2, 2, x => ({ ...x, overrun: 0.15 }), 'Cells, tariffs or transformers push capex 15% over budget.', 'Fixed-price battery supply and EPC; lock cell prices at financial close.'],
      ['Connection or permit delay', 'Build', 'Development lead', 3, 3, 2, 2, x => ({ ...x, delay: 6 }), 'Commercial operation slips six months, eating into contract revenue.', 'Connection assessment and municipal support secured before the bid; schedule float.'],
      ['Availability below the contract', 'Operations', 'Asset manager', 3, 3, 2, 2, x => ({ ...x, cf: 0.92 }), 'Outages hold availability at 92%, and the capacity payment falls with it.', 'Availability guarantee in the service agreement; spare modules on site.'],
      ['Thin arbitrage spreads', 'Market', 'Trading lead', 3, 2, 3, 2, x => ({ ...x, spread: 15 }), 'Day-ahead spreads compress to $15/MWh as more storage enters.', 'Value the project on the capacity contract; optimise bids across the day-ahead and real-time markets.'],
      ['Faster degradation and augmentation cost', 'Operations', 'Asset manager', 3, 2, 2, 1, x => ({ ...x, omx: 1.25, degr: 0.03 }), 'Cells fade faster; augmentation lifts O&M 25%.', 'Warranty on capacity retention; cycle limits in the dispatch strategy.'],
      ['Low capacity prices after the contract', 'Market', 'Commercial lead', 3, 2, 3, 2, x => ({ ...x, merchant: 150 }), 'Capacity earns $150/MW-business day after year 20.', 'Value on the contract; repower or recontract.'],
      ['Higher interest rates at close', 'Capital', 'Treasury', 3, 2, 2, 1, x => ({ ...x, rate: x.rate + 0.015 }), 'Debt prices 1.5 points higher.', 'Rate hedge from bid to close.'],
      ['Fire safety and community acceptance', 'Safety', 'HSE lead', 2, 4, 1, 3, null, 'A battery fire elsewhere hardens local opposition or fire-code rules.', 'Proven chemistry, spacing and suppression; early work with the fire department and community.'],
    ],
    swot: { S: ['20-year contracted capacity revenue', 'Fast build on a small site', '30% tax credit'], W: ['Cell supply concentrated in few countries', 'Degradation needs augmentation', 'Arbitrage revenue is uncertain'], O: ['Day-ahead market after Market Renewal', 'Co-location with solar and wind', 'Grid services as the system tightens'], T: ['Falling spreads as storage grows', 'Fire-safety rules and opposition', 'Tariffs on imported cells'] },
  },
  dr: {
    q: 'Should we launch Project Flexpeak, a 100 MW demand-response business in Ontario?',
    idea: 'Enrol <b>100 MW of curtailable load</b> from industrial and commercial sites and sell it into the <b>IESO Capacity Auction</b> for the summer and winter commitment periods, sharing 60% of the payments with customers. Add a second income: <b>peak-management contracts</b> with Class A customers, who pay Global Adjustment on their share of Ontario\'s five peak hours, so forecasting and avoiding those hours saves them money.',
    thesis: ['<b>Asset-light:</b> controls and meters, not power plants; little capital at risk.', '<b>Two incomes:</b> the annual Capacity Auction plus fees for helping Class A customers avoid the five peaks.', '<b>System need:</b> flexible demand is the cheapest capacity as Ontario demand grows.'],
    facts: [['2 periods', 'IESO Capacity Auction commitments run for summer and winter; demand response is a main source of capacity', 'IESO Capacity Auction'], ['5 hours', 'Class A customers pay Global Adjustment on their share of Ontario\'s five highest peak hours (ICI)', 'Ontario Industrial Conservation Initiative'], ['1 MW / 500 kW', 'peak demand to opt into Class A: above 1 MW, or above 500 kW in some sectors', 'Ontario ICI eligibility'], ['75%', 'growth in Ontario electricity demand forecast by 2050', 'IESO Annual Planning Outlook, 2024']],
    pipeline: [['Project Flexpeak: 100 MW aggregator', 'Build a business', '~$12M', 'Advance with peak-management contracts', 'good', 'Asset-light and quick; the auction price is volatile, so contracted fees are the condition.'], ['Behind-the-meter batteries for Class A sites', 'Add-on', '~$30M', 'Study next', 'good', 'Batteries deliver peak cuts more reliably than process shutdowns.'], ['Residential smart-thermostat program', 'Retail', '~$5M', 'Hold', 'warn', 'Small MW per customer and high acquisition cost.'], ['Buy an existing aggregator', 'M&A', '~$40M', 'Decline at asking price', 'bad', 'Pays today for auction prices that may not last.']],
    risks: [
      ['Capacity Auction prices fall', 'Market', 'Commercial lead', 4, 4, 3, 3, x => ({ ...x, merchant: 130 }), 'The auction clears at $130/MW-day for several years.', 'Peak-management fees as a second income; multi-year customer contracts; cost base that flexes with volume.'],
      ['Customers under-deliver when activated', 'Operations', 'Dispatch desk', 3, 4, 2, 3, x => ({ ...x, cf: 0.80 }), 'Sites shed only 80% of committed MW; payments fall and penalties apply.', 'Test activations, a portfolio buffer above the commitment, and penalties shared with customers.'],
      ['Customer churn', 'Commercial', 'Account management', 3, 3, 2, 2, x => ({ ...x, degr: 0.12 }), '12% of enrolled MW leaves every year.', 'Three-year contracts; value-added energy reporting; spread across many customers.'],
      ['Enablement costs overrun', 'Build', 'Operations', 3, 2, 2, 1, x => ({ ...x, overrun: 0.25 }), 'Controls and sales cost 25% more per site.', 'Standard kits; partner with installers on fixed prices.'],
      ['Platform cost overrun', 'Operations', 'CTO', 3, 2, 2, 1, x => ({ ...x, omx: 1.25 }), 'Software and dispatch costs run 25% over plan.', 'Buy rather than build where possible; cost per MW targets.'],
      ['Missed peak forecasts', 'Operations', 'Forecasting lead', 3, 3, 2, 2, null, 'The desk misses one of the five peak hours, and customers lose savings and trust.', 'Conservative alerting (more alerts, fewer misses); refund clause capped in the contract.'],
      ['Rule changes to the auction or ICI', 'Policy', 'Regulatory lead', 2, 5, 2, 4, null, 'Ontario changes how the Capacity Auction or Global Adjustment works.', 'Diversify across auction, contracts and storage; engage in IESO stakeholder sessions.'],
      ['Concentration in a few large customers', 'Commercial', 'CFO', 3, 3, 2, 2, null, 'Three customers make up half of the MW.', 'Cap any customer at 10% of the portfolio.'],
    ],
    swot: { S: ['Asset-light: little capital at risk', 'Two incomes: auction and peak management', 'Quick to scale'], W: ['Auction price set every year', 'Depends on customer behaviour', 'Customer churn'], O: ['Batteries at customer sites', 'Growing Class A base as more sites opt in', 'Data-centre and EV-charging load'], T: ['Rule changes to the auction or Global Adjustment', 'Competition from batteries', 'Industrial closures'] },
  },
  nuclear: {
    q: 'Should we invest in Project Lakeshore, a 300 MW small modular reactor?',
    idea: 'Fund a <b>300 MW small modular reactor</b> next to an existing nuclear site, with a <b>40-year contracted price</b> and a 60-year life. Licensing and construction take five years. The case is hypothetical: it tests what price and risk-sharing a first-of-a-kind unit needs before private capital can commit.',
    thesis: ['<b>Firm, low-carbon power</b> for 60 years, close to load and to existing transmission.', '<b>Long contract</b> with a creditworthy buyer; low-cost public financing for part of the debt.', '<b>Federal support:</b> clean-electricity investment tax credit (assumed 15%).'],
    facts: [['~50%', 'share of Ontario electricity that comes from nuclear', 'IESO and Ontario energy reports'], ['May 2025', 'Ontario approved the first of four 300 MW BWRX-300 units at Darlington', 'Government of Ontario, 2025'], ['$970M', 'Canada Infrastructure Bank financing toward the Darlington SMR', 'Canada Infrastructure Bank, 2022'], ['75%', 'growth in Ontario electricity demand forecast by 2050', 'IESO Annual Planning Outlook, 2024']],
    pipeline: [['Project Lakeshore: 300 MW SMR', 'Minority equity', '~$6.6B project', 'Advance with conditions', 'warn', 'Strategic and firm, but first-of-a-kind cost risk dominates. Needs risk-sharing and a price floor.'], ['Reactor refurbishment, life extension', 'Brownfield', '~$1B per unit', 'Advance', 'good', 'Known technology, known site, regulated return.'], ['Isotope and fuel supply chain', 'Private equity', '~$150M', 'Study next', 'good', 'Smaller ticket, growing demand from medicine and new reactors.'], ['Merchant nuclear without a contract', 'Greenfield', '>$6B', 'Decline', 'bad', 'Construction risk with no revenue certainty: no investor or lender takes both.']],
    risks: [
      ['First-of-a-kind cost overrun', 'Build', 'Project director', 4, 5, 3, 3, x => ({ ...x, overrun: 0.5 }), 'Final cost lands 50% over budget, as many recent reactors did.', 'Overrun sharing with the province above +25%; target-cost contract with the vendor; stage gates before each major commitment.'],
      ['Licensing or construction delay', 'Build', 'Licensing lead', 4, 4, 3, 3, x => ({ ...x, delay: 36 }), 'In-service slips three years.', 'Early regulator engagement; proven site; parallel licensing and long-lead procurement.'],
      ['Lower capacity factor in early years', 'Operations', 'Station manager', 3, 3, 2, 2, x => ({ ...x, cf: 0.85 }), 'Teething problems hold output at 85%.', 'Operator with fleet experience; vendor performance guarantees.'],
      ['Operating cost above plan', 'Operations', 'Station manager', 3, 3, 2, 2, x => ({ ...x, omx: 1.25 }), 'Staffing and security run 25% over budget.', 'Shared services with the existing station; fleet-wide training.'],
      ['Higher interest rates', 'Capital', 'Treasury', 3, 3, 2, 2, x => ({ ...x, rate: x.rate + 0.015 }), 'Blended debt cost 1.5 points higher.', 'Public lender for part of the debt; hedge during construction.'],
      ['Contract price set too low', 'Commercial', 'Commercial lead', 3, 5, 2, 3, null, 'The contracted price is fixed below the level the project needs.', 'Price reopener for verified cost changes, or move the asset into a regulated rate base.'],
      ['Policy and public support', 'Policy', 'Government relations', 2, 4, 2, 3, null, 'A change in government priorities slows the program.', 'Multi-party support; federal and provincial co-funding agreements.'],
      ['Waste and decommissioning liabilities', 'Long-term', 'Finance', 2, 3, 1, 2, null, 'Long-term liabilities are under-funded.', 'Segregated decommissioning fund from day one, priced into the contract.'],
    ],
    swot: { S: ['Firm, low-carbon power for 60 years', 'Existing site, grid and workforce', 'Long contracted price'], W: ['First-of-a-kind cost and schedule risk', 'Very large, lumpy capital commitment', 'Long payback'], O: ['Fleet of units cuts cost per unit', 'Export of know-how and supply chain', 'Industrial heat and hydrogen'], T: ['Cost overruns seen on recent Western reactors', 'Licensing timelines', 'Interest-rate and policy cycles'] },
  },
};
const TX = () => TEXT[state.case];
const lc1 = s => s.charAt(0).toLowerCase() + s.slice(1);

// ---------- icons ----------
const P = {
  screen: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', model: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  inputs: '<path d="M3 20h18"/><path d="M4 20c3 0 4-13 8-13s5 13 8 13"/>',
  simulate: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
  sensitivity: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  risks: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>', swot: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
  board: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/>', thesis: '<path d="M4 5h11a3 3 0 0 1 3 3v12H7a3 3 0 0 1-3-3z"/><path d="M8 9h6M8 13h6"/>',
  check: '<path d="m5 12 5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', play: '<path d="M7 5v14l11-7z"/>',
  print: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>', full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  wind: '<path d="M12 12v9M12 12 7 4M12 12l8 2M12 12l-7 5"/><circle cx="12" cy="12" r="1.5"/>',
  battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M7 10v4M11 10v4"/>',
  pulse: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  atom: '<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>',
};
const ico = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;
const pill = (tone, text) => `<span class="pill ${tone}">${ico(tone === 'good' ? 'check' : tone === 'bad' ? 'x' : 'alert')}${esc(text)}</span>`;

const STEPS = [
  { id: 'screen', title: 'Screen', long: 'Screen the opportunity', icon: 'screen', does: 'Mandate fit, market facts and the pipeline it competes with.', out: 'Go / no-go to model it' },
  { id: 'model', title: 'Model', long: 'Build the project model', icon: 'model', does: 'Capex, tax credit, debt sized on cover, output, contract revenue, IRR, NPV, LCOE.', out: 'Base-case returns' },
  { id: 'inputs', title: 'Inputs', long: 'Put ranges on the assumptions', icon: 'inputs', does: 'A probability curve for each of the 7 drivers, with correlations.', out: 'Input distributions' },
  { id: 'simulate', title: 'Simulate', long: 'Run the Monte Carlo', icon: 'simulate', does: 'Draw every input, rebuild 30–60 years of cash flow, repeat thousands of times.', out: 'Distribution of NPV and IRR' },
  { id: 'sensitivity', title: 'Sensitivity', long: 'Find what moves the answer', icon: 'sensitivity', does: 'Tornado, spider, two-way grid, break-evens and the bid floor price.', out: 'The price to bid' },
  { id: 'risks', title: 'Risks', long: 'Risks and opportunities', icon: 'risks', does: 'Each risk priced in IRR points, with owner and mitigation.', out: 'Conditions for approval' },
  { id: 'swot', title: 'SWOT', long: 'SWOT', icon: 'swot', does: 'Strengths, weaknesses, opportunities and threats on one page.', out: 'Strategy on one page' },
  { id: 'board', title: 'Board', long: 'Board presentation', icon: 'board', does: 'A 10-slide paper with recommendation, conditions and a vote.', out: 'Approve or decline' },
];
const stepOf = id => STEPS.findIndex(s => s.id === id);

// ---------- shared pieces ----------
function memoStrip() {
  const rec = recommended(state.lv), d = decide(rec), m = det(rec);
  const cond = CS().recText ? esc(CS().recText) : CS().rec.ppa ? `with ${esc(lc1(CS().gmpLabel))} and a price of at least ${pu(CS().rec.ppa)}` : `with a ${esc(lc1(CS().gmpLabel))}`;
  return `<div class="memo" role="note"><div class="memo-v"><span>${esc(CS().name)} · recommendation</span><b>${esc(d.verdict)}</b><em>${cond}</em></div>
    <div><span>Equity cheque</span><b>${f.money(m.equityIn, 1)}</b></div><div><span>Median equity IRR</span><b>${f.pct(stats(rec, 'irrE').p50)}</b></div>
    <div><span>Chance of value loss</span><b>${f.pct(pLoss(rec), 0)}</b></div><div><span>${esc(costLabel())}</span><b>${cu(m.lcoe)}</b></div></div>`;
}
function head(id, h1, lead, pqw) {
  const i = stepOf(id), s = STEPS[i];
  return memoStrip() + `<div class="head"><div class="eyebrow">Step ${i + 1} of ${STEPS.length} · ${esc(s.long)} · ${esc(CS().tech)}</div><h1>${h1}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</div>
  ${pqw ? `<div class="pqw"><div><h4>The question</h4><p>${pqw[0]}</p></div><div><h4>What this page does</h4><p>${pqw[1]}</p></div><div><h4>Why it matters</h4><p>${pqw[2]}</p></div></div>` : ''}`;
}
function pager(id) {
  const i = stepOf(id), prev = STEPS[i - 1], next = STEPS[i + 1];
  return `<nav class="pager" aria-label="Workflow">${prev ? `<a href="#/${prev.id}"><small>← Step ${i}</small><span>${esc(prev.long)}</span></a>` : `<a href="#/"><small>← Start</small><span>Overview</span></a>`}
  ${next ? `<a class="next" href="#/${next.id}"><small>Step ${i + 2} →</small><span>${esc(next.long)}</span></a>` : `<a class="next" href="#/thesis"><small>The origin →</small><span>The 2014 thesis</span></a>`}</nav>`;
}
function leversBar() {
  const lv = state.lv, c = CS();
  const pmin = Math.round(c.P.ppa * 0.6), pmax = Math.round(c.P.ppa * 1.5);
  return `<div class="levers noprint" id="levers"><span class="lt">Deal structure</span>
    <label class="lever">${esc(priceLabel())} <input type="range" min="${pmin}" max="${pmax}" step="1" value="${lv.ppa}" data-lv="ppa"><output>${pu(lv.ppa)}</output></label>
    <label class="lever">Max loan-to-cost <input type="range" min="0" max="0.8" step="0.05" value="${lv.ltc}" data-lv="ltc"><output>${f.pct(lv.ltc, 0)}</output></label>
    <label class="tog"><input type="checkbox" data-lv="contract" ${lv.contract ? 'checked' : ''}>${esc(c.contractLabel)}</label>
    <label class="tog"><input type="checkbox" data-lv="gmp" ${lv.gmp ? 'checked' : ''}>${esc(c.gmpLabel)}</label>
    <button class="btn reset" data-reset-lv>Reset</button></div>`;
}
function bindLevers() {
  const el = $('#levers'); if (!el) return;
  $$('input[data-lv]', el).forEach(inp => {
    const k = inp.dataset.lv;
    inp.addEventListener('input', () => { if (inp.type === 'range') inp.nextElementSibling.textContent = k === 'ppa' ? pu(+inp.value) : f.pct(+inp.value, 0); });
    inp.addEventListener('change', () => { state.lv[k] = inp.type === 'checkbox' ? inp.checked : +inp.value; saveLevers(); state.manual = null; render(true); });
  });
  $('[data-reset-lv]', el).addEventListener('click', () => { state.lv = { ...E.defaultLevers() }; saveLevers(); state.manual = null; render(true); });
}
function verdictBlock(lv, title) {
  const d = decide(lv);
  return `<div class="verdict ${d.tone}"><div class="ico">${ico(d.tone === 'good' ? 'check' : d.tone === 'bad' ? 'x' : 'alert')}</div>
    <div><div class="mut small">${esc(title)}</div><div class="big">${esc(d.verdict)}</div>
    <div class="checks">${d.checks.map(c => `<div class="chkrow"><span style="color:var(--${c.ok ? 'good' : 'bad'})">${ico(c.ok ? 'check' : 'x')}</span><div>${esc(c.label)} <span class="t">· ${esc(c.test)}</span></div><b>${esc(K.fmtBy(c.fmt, c.value))}</b></div>`).join('')}</div>
    <div class="mut small" style="margin-top:10px">${d.passed} of ${d.checks.length} tests passed on ${f.int(lv.trials)} simulated futures.</div></div></div>`;
}
const kpi = (l, v, n, cls = '') => `<div class="kpi ${cls}"><div class="l">${esc(l)}</div><div class="v">${v}</div>${n ? `<div class="n">${n}</div>` : ''}</div>`;
const howto = t => `<div class="howto"><b>How to read it:</b> ${t}</div>`;
function caseCards() {
  return `<div class="dgrid cases">${Object.values(E.CASES).map(c => `<button class="dopt case-opt ${state.case === c.key ? 'on' : ''}" data-case="${c.key}"><span class="cicon">${ico(c.icon)}</span><b>${esc(c.name)}</b><span>${esc(c.tech)}: ${esc(c.title)}</span></button>`).join('')}</div>`;
}

// ---------- overview ----------
function pageHome() {
  const lv = state.lv, rec = recommended(lv), sub = submitted(lv), m = det(rec), se = stats(rec, 'irrE');
  const dSub = decide(sub), failed = dSub.checks.filter(c => !c.ok);
  const MAP = [['Investment and financial analysis of energy projects', 'Model · Simulate', 'model'], ['Valuation, IRR, NPV, LCOE and bid pricing', 'Model · Sensitivity', 'sensitivity'], ['Sensitivity and scenario analysis', 'Sensitivity', 'sensitivity'], ['Risk identification and mitigation', 'Risks', 'risks'], ['Market and competitive research', 'Screen', 'screen'], ['Investment committee and board materials', 'Board', 'board']];
  return {
    html: memoStrip() + `<div class="head"><div class="eyebrow">Energy case studies · hypothetical projects</div>
      <h1>${esc(TX().q)}</h1>
      <p class="lead">Five energy investments under Ontario rules (solar, wind, battery storage, demand response and a small modular reactor), each worked the way an investment analyst takes a project to an investment committee: screen, model, put a probability on every assumption, simulate thousands of futures, find the price to bid, price the risks and write the board paper.</p></div>
      ${company ? `<div class="card" style="margin-bottom:18px;border-left:4px solid var(--gold, var(--blue))"><div class="eyebrow">Prepared for ${esc(company.name)} · ${esc(company.role)}</div><p style="margin:0">${esc(company.note)}</p></div>` : ''}
      <section class="sec" style="margin-top:0"><div class="sec-h"><div><h2>Choose a case</h2><p>The same engine runs all five; every page follows the case you pick.</p></div></div>${caseCards()}</section>
      <div class="hero-grid sec">
        <div>${verdictBlock(rec, 'Recommendation for ' + CS().name)}
          <p class="small mut" style="margin-top:10px">As submitted (${CS().subText ? esc(CS().subText) : 'no ' + esc(lc1(CS().gmpLabel))}${CS().rec.ppa ? `, ${pu(lv.ppa)}` : ''}): <b>${esc(dSub.verdict)}</b>${failed.length ? ' · fails ' + failed.map(c => esc(c.test.toLowerCase())).join('; ') : ''}.</p></div>
        <div class="kpis">
          ${kpi('Total project cost', f.money(m.total, 1), perKw(m.total) + ' per kW')}
          ${kpi('Investment tax credit', f.money(m.itcAmt, 1), f.pct(CS().P.itc, 0) + ' of capital cost')}
          ${kpi('Equity IRR, median', f.pct(se.p50), '1-in-10 bad case ' + f.pct(se.p10), 'sage')}
          ${kpi('Chance it destroys value', f.pct(pLoss(rec), 0), 'NPV below zero at ' + f.pct(rec.hurdleU, 1))}
          ${kpi(costLabel(), cu(m.lcoe), 'vs ' + costBenchLabel(m, rec))}
          ${kpi('Bid floor: ' + lc1(priceLabel()), pu(bid(rec)), 'lowest that earns the equity hurdle', 'hero')}
        </div>
      </div>
      <section class="sec"><div class="sec-h"><div><h2>The workflow</h2><p>Eight steps, then the 2014 thesis this app grew out of.</p></div><a class="btn pri" href="#/screen">Start at step 1 ${ico('arrow')}</a></div>
        <div class="flow">${STEPS.map((s, i) => `<a href="#/${s.id}"><div class="num">STEP ${i + 1}</div><h3>${ico(s.icon)}${esc(s.long)}</h3><p>${esc(s.does)}</p><div class="out">→ ${esc(s.out)}</div></a>`).join('')}</div></section>
      <section class="sec grid g21">
        <div class="card"><h2>What energy investment roles ask, and where it is here</h2><p class="sub">Common duties in investment, project-finance and corporate-development postings at utilities and developers.</p>
          <div class="tbl-wrap"><table class="t wrap map"><thead><tr><th>Duty</th><th>In this app</th></tr></thead><tbody>${MAP.map(([a, b, l]) => `<tr><td>${esc(a)}</td><td><a href="#/${l}">${esc(b)}</a></td></tr>`).join('')}</tbody></table></div></div>
        <div class="card"><h2>Ground rules</h2><p class="sub">So nobody mistakes the demo for the real thing.</p>
          <ul class="small" style="padding-left:18px;margin:0;display:grid;gap:8px;color:var(--ink2)"><li>Sunfield, Northwind, Keystone, Flexpeak and Lakeshore do not exist. Costs, prices and forecasts are assumptions written for this case.</li><li>Public facts are cited where used; tax-credit eligibility is an assumption, not tax advice.</li><li>Not affiliated with any utility, developer, agency or the IESO.</li><li>Change any input and every chart and slide follows.</li></ul></div>
      </section>
      <section class="sec"><div class="me-card"><div class="av">TC</div><div><h3>Built by Tiago Costa</h3><p>Electrical engineer and former energy trader at EDP in Brazil, where he wrote the business plan that launched EDP Solar and took it to the Executive Board. His 2014 thesis compared solar, wind and other distributed generation on NPV and IRR, and ended by recommending Monte Carlo analysis as the next step. This app is that next step.</p></div><a class="btn" href="#/thesis">The thesis ${ico('arrow')}</a></div></section>`,
  };
}

// ---------- screen ----------
function pageScreen() {
  const lv = state.lv, m = det(lv), t = TX();
  const score = [
    ['Contracted revenue', lv.contract ? `${CS().contractLabel} covers the debt` : 'No contract in this scenario: all output sold at market prices', lv.contract ? 'good' : 'bad', lv.contract ? 'Yes' : 'No'],
    ['Return beats the cost of capital', `Base-case project IRR ${f.pct(m.irrU)} vs ${f.pct(lv.hurdleU, 1)} hurdle`, m.irrU > lv.hurdleU ? 'good' : 'bad', m.irrU > lv.hurdleU ? 'Yes, before risk' : 'No'],
    ['Price is competitive', `${costBenchLabel(m, lv)} vs ${lc1(costLabel())} ${cu(m.lcoe)}`, costBench(m, lv) >= m.lcoe ? 'good' : 'warn', costBench(m, lv) >= m.lcoe ? 'Yes' : 'Tight'],
    ['Lenders can finance it', `Debt sized on 1.40× cover; ${f.pct(m.loan / m.total, 0)} of cost`, 'good', 'Yes'],
    ['Construction risk is manageable', CS().key === 'nuclear' ? 'First-of-a-kind build: the main risk, tested on step 6' : 'Proven technology, fixed-price contracts available', CS().key === 'nuclear' ? 'warn' : 'good', CS().key === 'nuclear' ? 'Watch' : 'Yes'],
    ['Supports decarbonization and demand growth', 'Non-emitting supply for a growing Ontario grid', 'good', 'Strong'],
  ];
  return {
    html: head('screen', esc(t.q), 'Before building a model, check the idea against the mandate and the facts. Most ideas should stop here, cheaply.',
      ['Is this project worth a full model, and does the market support it?', 'Lays out the thesis, public facts, a mandate scorecard and the other ideas competing for the same capital.', 'Analyst time and capital are both limited. Screening keeps the pipeline honest.']) + `
      <div class="grid g21"><div class="card"><h2>The project in one paragraph</h2><p class="sub">Hypothetical, written for this case.</p><p>${t.idea}</p>
        <h3 style="margin-top:14px">The thesis in three lines</h3><ul style="padding-left:18px;margin:8px 0 0;display:grid;gap:6px;color:var(--ink2)">${t.thesis.map(x => `<li>${x}</li>`).join('')}</ul></div>
        <div class="card"><h2>Public facts that frame it</h2><p class="sub">Cited; read November 2026.</p><div class="facts">${t.facts.map(([v, d, s]) => `<div class="fact"><div><div class="v">${esc(v)}</div></div><div>${esc(d)} <div class="s">${esc(s)}</div></div></div>`).join('')}</div></div></div>
      <div class="card sec"><h2>Mandate scorecard</h2><p class="sub">Live: rows update with the deal structure.</p>
        <div class="tbl-wrap"><table class="t wrap"><thead><tr><th>Test</th><th>Evidence</th><th style="text-align:right">Result</th></tr></thead><tbody>${score.map(([a, b, tn, l]) => `<tr><td><b>${esc(a)}</b></td><td class="muted">${esc(b)}</td><td style="text-align:right">${pill(tn, l)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card sec"><h2>The pipeline it competes with</h2><p class="sub">Capital goes to the best idea, not the first one. Hypothetical ideas screened this quarter.</p>
        <div class="tbl-wrap"><table class="t wrap"><thead><tr><th>Idea</th><th>Type</th><th>Size</th><th>Outcome</th><th>Reason</th></tr></thead><tbody>${t.pipeline.map(r => `<tr><td><b>${esc(r[0])}</b></td><td class="muted">${esc(r[1])}</td><td>${esc(r[2])}</td><td>${pill(r[4], r[3])}</td><td class="muted">${esc(r[5])}</td></tr>`).join('')}</tbody></table></div></div>
      ${pager('screen')}`,
  };
}

// ---------- model ----------
function pageModel() {
  const lv = state.lv, m = det(lv), parts = E.npvParts(m, lv), c = CS();
  const codIdx = Math.ceil(m.cod), rows = m.rows.slice(codIdx, codIdx + 12).map((r, k) => ({ ...r, cfe: m.cfE[codIdx + k] }));
  const cell = v => `<td class="${v < 0 ? 'neg' : ''}">${f.money(v, v !== 0 && Math.abs(v) < 1e9 ? 1 : 2)}</td>`;
  const line = (label, get, cls = '', fmt) => `<tr class="${cls}"><td>${label}</td>${rows.map(r => fmt ? `<td>${fmt(get(r))}</td>` : cell(get(r))).join('')}</tr>`;
  return {
    html: head('model', 'What does the base case earn?', `One set of planning numbers for ${esc(c.name)}: ${esc(c.title)}, built the way a project-finance lender reads it.`,
      ['If every assumption lands on plan, what do the project and its equity earn?', 'Builds capex and the tax credit, sizes debt on cash-flow cover, projects output and revenue over the asset life, and computes IRR, NPV and LCOE.', 'It is the starting point. The simulation shows why one base case is not enough.']) + leversBar() + `
      <div class="kpis">
        ${kpi('Total project cost', f.money(m.total, 1), perKw(m.total) + ' per kW')}
        ${kpi('Investment tax credit', f.money(m.itcAmt, 1), 'received at commercial operation')}
        ${kpi('Debt sized by lenders', f.money(m.loan, 1), f.pct(m.loan / m.total, 0) + ' of cost' + (m.debtSized ? ' (cover binds)' : ''))}
        ${CAP() ? kpi('Revenue, first full year', f.money(m.revYear, 1), f.money(m.firstYear.capRev, 1) + ' capacity · ' + f.money(m.firstYear.mktRev, 1) + ' ' + esc(CS().mktLabel || 'market')) : kpi('Output, first full year', gwh(m.mwhYear), 'capacity factor ' + f.pct(E.baseOf(lv).cf, 1))}
        ${kpi('Project IRR', f.pct(m.irrU), 'after tax · hurdle ' + f.pct(lv.hurdleU, 1))}
        ${kpi('Equity IRR', f.pct(m.irrE), 'hurdle ' + f.pct(lv.hurdleE, 1), 'sage')}
        ${kpi('NPV', f.money(m.npvU, 1), 'value over the hurdle', 'hero')}
        ${kpi(costLabel(), cu(m.lcoe), costBenchLabel(m, lv))}
      </div>
      <div class="grid g2 sec">
        <div class="card"><h2>Sources and uses</h2><p class="sub">Where the money goes, and who puts it in.</p><div class="tbl-wrap"><table class="t"><thead><tr><th>Uses</th><th>Amount</th><th>Per kW</th></tr></thead><tbody>
          <tr><td>Equipment, construction and development</td><td>${f.money(m.build, 2)}</td><td>${perKw(m.build)}</td></tr>
          <tr><td>Delay carrying cost</td><td>${f.money(m.delayCost, 2)}</td><td></td></tr>
          <tr class="sum"><td>Total</td><td>${f.money(m.total, 2)}</td><td>${perKw(m.total)}</td></tr></tbody>
          <thead><tr><th>Sources</th><th></th><th></th></tr></thead><tbody>
          <tr><td>Term loan (sized on ${'1.40×'} cover)</td><td>${f.money(m.loan, 2)}</td><td>${f.pct(m.loan / m.total, 0)}</td></tr>
          <tr><td>Equity, before the tax credit</td><td>${f.money(m.total - m.loan, 2)}</td><td>${f.pct(1 - m.loan / m.total, 0)}</td></tr>
          <tr class="sub"><td>Investment tax credit returned to equity at COD</td><td>${f.money(m.itcAmt, 2)}</td><td></td></tr></tbody></table></div>
          ${howto('lenders lend what the planned cash flow can repay with a 1.40× cushion, up to the loan-to-cost cap. Equity funds the rest and gets the tax credit back once the plant runs.')}</div>
        <div class="card"><h2>Where the NPV comes from</h2><p class="sub">Each part in today's money at ${f.pct(lv.hurdleU, 1)}.</p><div class="chart" id="ch-wf"></div>
          ${howto('build cost first; the tax credit and decades of operating cash flow pay it back. What is left after tax is the value created over the hurdle.')}</div>
      </div>
      <div class="card sec"><div class="sec-h"><div><h2>Cash flow over the life of the asset</h2><p>${state.cf === 'U' ? 'The project on its own, as if paid in cash.' : 'What equity puts in and takes out, after the loan.'}</p></div>
        <div class="seg" id="cfseg"><button data-cf="U" class="${state.cf === 'U' ? 'on' : ''}">Project</button><button data-cf="E" class="${state.cf === 'E' ? 'on' : ''}">Equity</button></div></div>
        <div class="legend"><span><i class="sw" style="background:${C.orange}"></i>Capital spent</span><span><i class="sw" style="background:${C.teal}"></i>Investment tax credit</span><span><i class="sw" style="background:${C.blue}"></i>${state.cf === 'U' ? 'Operating cash flow after tax' : 'Cash to equity after debt and tax'}</span></div>
        <div class="chart" id="ch-cf"></div>
        ${howto(`the step down in year ${c.P.term} after operation starts is the end of the contract: from then on the plant sells at market prices.`)}</div>
      <div class="card sec"><h2>Pro forma, first 12 years of operation</h2><p class="sub">Base case, nominal Canadian dollars.</p><div class="tbl-wrap"><table class="t"><thead><tr><th></th>${rows.map(r => `<th>${r.year}</th>`).join('')}</tr></thead><tbody>
        ${line(CS().outLabel || 'Output', r => r.mwh, 'sub', v => gwh(v))}${CAP() ? line('Capacity revenue', r => r.capRev) + line(esc(CS().mktLabel || 'Market revenue'), r => r.mktRev) : line('Average price', r => r.price, 'sub', v => '$' + Math.round(v))}
        ${line('<b>Revenue</b>', r => r.rev, 'hl')}${line('Operating costs', r => -r.opex)}${line('<b>Operating cash flow</b>', r => r.ebitda, 'hl')}
        ${line('Debt service', r => -r.ds)}${line('Debt cover', r => r.dscr, 'sub', v => Number.isFinite(v) ? f.x(v) : '–')}
        ${line('Income tax (after interest)', r => -r.taxE)}${line('Investment tax credit', r => r.itc)}
        ${line('<b>Cash to equity</b>', r => r.cfe, 'sum')}</tbody></table></div>
        ${howto('accelerated tax depreciation (Class 43.2 style for renewables) means little cash tax in the early years, which is part of why the equity return beats the project return.')}</div>
      <div class="card sec"><h2>Debt cover by year</h2><p class="sub">Operating cash flow divided by debt service. Lenders lock up cash below about 1.10×.</p><div class="chart" id="ch-dscr"></div></div>
      ${pager('model')}`,
    mount() { bindLevers(); $$('#cfseg button').forEach(b => b.addEventListener('click', () => { state.cf = b.dataset.cf; render(true); })); },
    draw() {
      K.waterfall($('#ch-wf'), { steps: parts, label: 'NPV waterfall' });
      const U = state.cf === 'U', T = m.T;
      const a = m.rows.map(r => -r.capex * (U ? 1 : 1 - (m.loan / m.total))), b = m.rows.map(r => r.itc), cc = m.rows.map((r, t) => U ? r.ebitda - r.taxU : r.ebitda - r.ds - r.taxE);
      const years = m.rows.map(r => r.year).slice(0, T);
      K.cashBars($('#ch-cf'), { years, series: [{ label: 'Capital spent', color: C.orange, values: a }, { label: 'Investment tax credit', color: C.teal, values: b }, { label: U ? 'Operating cash after tax' : 'Cash to equity', color: C.blue, values: cc }], label: 'Cash flow', height: 300 });
      const dr = m.rows.filter(r => Number.isFinite(r.dscr) && r.op > 0.99);
      if (dr.length) K.lines($('#ch-dscr'), { x: dr.map(r => r.year), series: [{ label: 'Debt cover', color: C.blue, values: dr.map(r => r.dscr) }], fmtY: v => f.x(v), refs: [{ y: 1.1, label: 'Lock-up 1.10×' }], dots: true, height: 220 });
      else $('#ch-dscr').innerHTML = '<p class="mut">No debt in this scenario.</p>';
    },
  };
}

// ---------- inputs ----------
function paramFields(i, idx) {
  const d = i.d, sc = i.fmt.startsWith('pct') ? 100 : 1, u = i.fmt.startsWith('pct') ? '%' : i.fmt === 'mwh' ? '$/MWh' : i.fmt === 'mwbd' ? '$/MW-bd' : i.fmt === 'mwd' ? '$/MW-day' : i.fmt === 'x2' ? '×' : '';
  const fld = (name, label, v) => `<label>${label}${u ? ' (' + u + ')' : ''}<input type="number" step="any" data-i="${idx}" data-p="${name}" value="${+(v * sc).toFixed(3)}"></label>`;
  if (d.type === 'normal') return fld('mean', 'Mean', d.mean) + fld('sd', 'Spread (1 sd)', d.sd);
  if (d.type === 'tri') return fld('min', 'Low', d.min) + fld('mode', 'Most likely', d.mode) + fld('max', 'High', d.max);
  if (d.type === 'discrete') return d.values.map((v, k) => `<label>${v} mo (%)<input type="number" step="any" data-i="${idx}" data-p="p${k}" value="${+(d.p[k] * 100).toFixed(1)}"></label>`).join('');
  return '';
}
function pageInputs() {
  const lv = state.lv, s = sim(lv), eff = E.effectiveInputs(lv), rel = E.CORR.filter(([a, b]) => E.INPUT_KEYS.includes(a) && E.INPUT_KEYS.includes(b));
  return {
    html: head('inputs', 'How wrong could each assumption be?', 'Each driver gets a range and a shape. Edit any of them and the whole study reruns.',
      ['For each driver of value, what is the realistic range, and is the risk symmetric?', 'Shows a probability curve per input, its base value, its 1-in-10 low and high, and the correlations between inputs.', 'Returns depend on the shape of the risk. A construction overrun has a long tail; a saving does not.']) + `
      <div class="levers noprint"><span class="lt">Your edits</span><span class="small">Type a new value and press Enter. ${lv.gmp ? `<b>${esc(CS().gmpLabel)} is on, so the overrun and delay curves are the contracted ones.</b>` : ''}</span><button class="btn reset" id="reset-d">Restore inputs</button></div>
      <div class="incards">${eff.map((i, idx) => {
        const d = i.d, lock = lv.gmp && CS().gmpDist[i.key];
        return `<div class="incard"><div class="ihead"><h3>${esc(i.label)}</h3><span class="grp">${esc(i.group)}</span></div><p class="why">${esc(i.why)}</p><div class="chart" id="cv-${i.key}"></div>
          <div class="stats"><span>P10 <b>${esc(fmtV(i.fmt, E.dist.quantile(d, 0.1)))}</b></span><span>Base <b>${esc(fmtV(i.fmt, E.dist.base(d)))}</b></span><span>P90 <b>${esc(fmtV(i.fmt, E.dist.quantile(d, 0.9)))}</b></span></div>
          <div class="params">${lock ? '<span class="small mut">Set by the contract structure.</span>' : paramFields(E.INPUTS[idx], idx)}</div></div>`;
      }).join('')}</div>
      <div class="card sec"><h2>Inputs that move together</h2><p class="sub">Some risks arrive together.</p><div class="tbl-wrap"><table class="t wrap"><thead><tr><th>Pair</th><th>Why</th><th style="text-align:right">Set</th><th style="text-align:right">Achieved</th></tr></thead><tbody>
        ${rel.map(([a, b, rho, why]) => `<tr><td><b>${esc(inputBy(a).short)} ↔ ${esc(inputBy(b).short)}</b></td><td class="muted">${esc(why)}</td><td style="text-align:right">${rho.toFixed(2)}</td><td style="text-align:right">${E.spearman(s.x[a], s.x[b]).toFixed(2)}</td></tr>`).join('')}</tbody></table></div>
        ${howto('all seven inputs are drawn together through a Gaussian copula, so these pairs keep their relationship. Delay reads a little lower because it takes only four values.')}</div>
      ${pager('inputs')}`,
    mount() {
      $$('input[data-p]').forEach(inp => inp.addEventListener('change', () => {
        const i = E.INPUTS[+inp.dataset.i], p = inp.dataset.p, sc = i.fmt.startsWith('pct') ? 100 : 1, d = JSON.parse(JSON.stringify(i.d)), v = +inp.value;
        if (!Number.isFinite(v)) return;
        if (p.startsWith('p') && d.type === 'discrete') { d.p[+p.slice(1)] = Math.max(0, v / 100); const t = d.p.reduce((a, b) => a + b, 0) || 1; d.p = d.p.map(x => x / t); } else d[p] = v / sc;
        if (d.type === 'tri' && !(d.min < d.max && d.mode >= d.min && d.mode <= d.max)) { inp.style.borderColor = C.bad; return; }
        if (d.type === 'normal' && !(d.sd > 0)) { inp.style.borderColor = C.bad; return; }
        i.d = d; saveDists(); state.manual = null; render(true);
      }));
      $('#reset-d').addEventListener('click', () => { E.INPUTS.forEach((i, k) => { i.d = JSON.parse(JSON.stringify(ORIGINAL[state.case][k])); }); saveDists(); render(true); });
    },
    draw() {
      const s = sim(lv);
      E.effectiveInputs(lv).forEach(i => K.curve($('#cv-' + i.key), { d: i.d, range: E.dist.range(i.d), pdf: v => E.dist.pdf(i.d, v), cdf: v => cdfOf(i.d, v), fmt: fmtIn(i.key), base: E.dist.base(i.d), p10: E.dist.quantile(i.d, 0.1), p90: E.dist.quantile(i.d, 0.9), samples: s.x[i.key], tick: v => v + ' mo', height: 110, label: i.label }));
    },
  };
}

// ---------- simulate ----------
function pageSimulate() {
  const lv = state.lv, s = sim(lv), m0 = det(lv);
  if (!state.manual) state.manual = { r: E.rng(4242), npvs: [], last: null, timer: null, full: false };
  const sn = stats(lv, 'npvU'), se = stats(lv, 'irrE'), su = stats(lv, 'irrU'), sl = stats(lv, 'lcoe'), sd = stats(lv, 'minDscr');
  const pl = pLoss(lv), pE = E.probBelow(s.irrE, lv.hurdleE);
  const row = (l, st, fm) => `<tr><td>${l}</td><td>${fm(st.p5)}</td><td>${fm(st.p10)}</td><td><b>${fm(st.p50)}</b></td><td>${fm(st.mean)}</td><td>${fm(st.p90)}</td><td>${fm(st.p95)}</td></tr>`;
  const lo = sn.p5 - (sn.p50 - sn.p5) * 0.6, hi = sn.p95 + (sn.p95 - sn.p50) * 0.6;
  function drawPipe(animate) {
    const M = state.manual; if (!M || !$('#mh')) return;
    $('#cnt').textContent = M.npvs.length ? `trial ${f.int(M.npvs.length)}` : '';
    E.effectiveInputs(lv).forEach(i => { const v = M.last ? M.last.x[i.key] : null; $('#mv-' + i.key).textContent = v == null ? '–' : fmtV(i.fmt, v); K.curve($('#mc-' + i.key), { d: i.d, range: E.dist.range(i.d), pdf: v2 => E.dist.pdf(i.d, v2), cdf: v2 => cdfOf(i.d, v2), fmt: fmtIn(i.key), value: v, tick: v2 => v2 + 'm', height: 58, label: i.label }); });
    if (M.last) {
      const m = M.last.m;
      K.cashBars($('#mcf'), { years: m.rows.map(r => r.year), height: 190, series: [{ label: 'Capital', color: C.orange, values: m.rows.map(r => -r.capex) }, { label: 'Tax credit', color: C.teal, values: m.rows.map(r => r.itc) }, { label: 'Operating cash after tax', color: C.blue, values: m.rows.map(r => r.ebitda - r.taxU) }], label: 'Trial cash flows' });
      $('#mcf-n').textContent = `Cost ${f.money(m.total, 1)} · ${costLabel()} ${cu(m.lcoe)} · COD ${(E.BASE_YEAR + m.cod).toFixed(1)}`;
      const el = $('#tnpv'); el.textContent = f.money(m.npvU, 1); el.className = 'trialnpv ' + (m.npvU < 0 ? 'neg' : 'pos');
      $('#tirr').innerHTML = `Project IRR <b>${f.pct(m.irrU)}</b> · equity IRR <b>${f.pct(m.irrE)}</b>`;
      $('#tlast').innerHTML = M.full ? `All ${f.int(M.npvs.length)} trials loaded.` : M.npvs.slice(-6, -1).reverse().map(v => `<span style="color:${v < 0 ? C.orange : C.blue};font-weight:700">${f.money(v, 1)}</span>`).join(' · ');
      if (animate) { $('#st-out').classList.remove('flash'); void $('#st-out').offsetWidth; $('#st-out').classList.add('flash'); }
    }
    if (M.npvs.length) K.histogram($('#mh'), { bins: E.histogram(Float64Array.from(M.npvs), 40, lo, hi), fmt: v => f.money(v, 0), split: 0, height: 210, markers: [{ x: 0, label: 'Zero', dash: true }], dots: !M.full && M.last ? [{ x: Math.min(hi, Math.max(lo, M.last.m.npvU)) }] : [], label: 'Trial NPVs' });
    else $('#mh').innerHTML = `<div style="height:120px;display:grid;place-items:center;border:1px dashed var(--line2);border-radius:10px" class="mut small">No trials yet</div>`;
  }
  return {
    html: head('simulate', `What happens across ${f.int(lv.trials)} possible futures?`, 'Draw one value from every input curve, rebuild the whole life of the asset, record NPV, IRR and the cost of power, and repeat.',
      ['What is the range of outcomes, and how likely is a loss?', 'Shows one trial at a time, then the full result with probabilities.', 'A board approves a range, not a point. My 2014 thesis named this as the next step; here it is.']) + leversBar() + `
      <div class="card"><div class="sec-h"><div><h2>Watch it work</h2><p>Each click draws all seven inputs at once, rebuilds the cash flows and drops the trial's NPV into the pile.</p></div>
        <div class="simbar" style="margin:0"><button class="btn blue" id="b1">${ico('play')}Draw one trial</button><button class="btn" id="b25">Draw 25</button><button class="btn pri" id="ball">Run all ${f.int(lv.trials)}</button><button class="btn" id="brs">Reset</button></div></div>
        <div class="pipe"><div class="stage" id="st-in"><h3><span>1 · Sample the inputs</span><span class="counter" id="cnt"></span></h3><div class="mini-in">${E.INPUTS.map(i => `<div class="mi"><div class="nm"><span>${esc(i.short)}</span><b id="mv-${i.key}">–</b></div><div class="chart" id="mc-${i.key}"></div></div>`).join('')}</div></div>
          <div class="arrow">${ico('arrow')}</div><div class="stage"><h3><span>2 · Rebuild the cash flows</span></h3><div class="chart" id="mcf"></div><div class="small mut" id="mcf-n">Press "Draw one trial" to start.</div></div>
          <div class="arrow">${ico('arrow')}</div><div class="stage" id="st-out"><h3><span>3 · Record the result</span></h3><div class="mut small">NPV of this trial</div><div class="trialnpv" id="tnpv">–</div><div class="small" id="tirr"></div><div class="small mut" id="tlast" style="margin-top:8px"></div></div></div>
        <h3 style="margin:18px 0 6px">4 · The pile grows into a distribution</h3><div class="chart" id="mh"></div></div>
      <section class="sec"><div class="sec-h"><div><h2>Full result: ${f.int(lv.trials)} trials</h2><p>Seeded, so the numbers repeat.</p></div></div>
        <div class="kpis">${kpi('Median NPV', f.money(sn.p50, 1), 'base case ' + f.money(m0.npvU, 1), 'hero')}${kpi('Chance NPV is below zero', f.pct(pl, 0), 'project earns less than ' + f.pct(lv.hurdleU, 1))}${kpi('Median equity IRR', f.pct(se.p50), 'base case ' + f.pct(m0.irrE), 'sage')}${kpi('Chance equity misses hurdle', f.pct(pE, 0), 'below ' + f.pct(lv.hurdleE, 1))}${kpi('Median ' + lc1(costLabel()), cu(sl.p50), '1 in 10 above ' + cu(sl.p90))}${kpi('Debt cover, 1-in-10', Number.isFinite(sd.p10) ? f.x(sd.p10) : '–', 'worst year, after start-up')}</div>
        <div class="grid g2 sec"><div class="card"><h2>Net present value</h2><p class="sub">Value created over the ${f.pct(lv.hurdleU, 1)} hurdle.</p><div class="chart" id="h-npv"></div>${howto('left of the dashed line (orange) earns less than the cost of capital.')}</div>
          <div class="card"><h2>Equity IRR</h2><p class="sub">With project debt, after tax.</p><div class="chart" id="h-irr"></div>${howto(`the dashed line is the ${f.pct(lv.hurdleE, 1)} equity hurdle.`)}</div></div>
        <div class="grid g2 sec"><div class="card"><h2>Chance of reaching a return</h2><p class="sub">Hover for the odds of at least any equity IRR.</p><div class="chart" id="c-irr"></div></div>
          <div class="card"><h2>${esc(costLabel())} across trials</h2><p class="sub">Levelized cost against ${CAP() ? 'first-year revenue per kW' : 'the contract price'}.</p><div class="chart" id="h-lcoe"></div>${howto('trials left of the contract price (blue) make money on every MWh; the rest do not.')}</div></div>
        <div class="card sec"><h2>The numbers behind the charts</h2><div class="tbl-wrap"><table class="t"><thead><tr><th>Output</th><th>P5</th><th>P10</th><th>Median</th><th>Mean</th><th>P90</th><th>P95</th></tr></thead><tbody>
          ${row('NPV (project)', sn, v => f.money(v, 1))}${row('Project IRR', su, v => f.pct(v))}${row('Equity IRR', se, v => f.pct(v))}${row(esc(costLabel()), sl, v => cu(v))}</tbody></table></div></div>
        <div class="card sec" style="background:var(--sage);border-color:#d5ddbf"><h2>Why the median is below the base case</h2><p style="margin:8px 0 0;color:var(--ink2)">The base case uses the most likely value of each input, but the risks are lopsided: overruns and delays only go one way, and resource has more room to disappoint. Averaging over the real shapes moves the typical equity return by <b>${f.pts(se.p50 - m0.irrE)}</b>. One spreadsheet scenario cannot show this.</p></div></section>
      ${pager('simulate')}`,
    mount() {
      bindLevers(); const M = state.manual;
      const one = () => { const { x } = E.draw(M.r, E.effectiveInputs(state.lv)); const m = E.model(x, state.lv, true); M.npvs.push(m.npvU); M.last = { x, m }; M.full = false; };
      $('#b1').addEventListener('click', () => { one(); drawPipe(true); });
      $('#b25').addEventListener('click', () => { clearInterval(M.timer); let k = 0; M.timer = setInterval(() => { one(); drawPipe(true); if (++k >= 25) clearInterval(M.timer); }, 110); });
      $('#ball').addEventListener('click', () => { clearInterval(M.timer); M.npvs = Array.from(s.npvU); M.full = true; if (!M.last) one(); drawPipe(false); });
      $('#brs').addEventListener('click', () => { clearInterval(M.timer); state.manual = null; render(true); });
    },
    draw() {
      drawPipe(false);
      K.histogram($('#h-npv'), { bins: E.histogram(s.npvU, 44, lo, hi), fmt: v => f.money(v, 0), split: 0, label: 'NPV', markers: [{ x: 0, label: 'Zero', dash: true }, { x: sn.p50, label: 'Median', color: C.ink2 }, { x: m0.npvU, label: 'Base', color: C.ink2, dash: true }] });
      K.histogram($('#h-irr'), { bins: E.histogram(s.irrE, 44, Math.max(-0.1, se.p5 - 0.04), se.p95 + 0.04), fmt: v => f.pct(v, 0), split: lv.hurdleE, label: 'Equity IRR', markers: [{ x: lv.hurdleE, label: 'Hurdle', dash: true }, { x: se.p50, label: 'Median', color: C.ink2 }] });
      K.cdf($('#c-irr'), { sorted: E.sorted(s.irrE), fmt: v => f.pct(v, 0), markers: [{ x: lv.hurdleE, label: 'Hurdle' }] });
      const lb = E.histogram(s.lcoe, 40, sl.p5 - (sl.p50 - sl.p5), sl.p95 + (sl.p95 - sl.p50));
      const bench = costBench(m0, lv); K.histogram($('#h-lcoe'), { bins: lb.map(b => ({ ...b })), fmt: v => '$' + Math.round(v), split: bench, color: C.blue, label: 'Levelized cost', markers: [{ x: bench, label: CAP() ? 'Revenue per kW' : 'Contract price', dash: true }] });
      // flip colours: below the contract price is good (blue)
      $$('#h-lcoe path.bar').forEach(p => { const fill = p.getAttribute('fill'); p.setAttribute('fill', fill === C.orange ? C.blue : C.orange); });
    },
  };
}

// ---------- sensitivity ----------
const OUTS = { irrE: { label: 'Equity IRR', fmt: v => f.pct(v, 1), swing: v => (v * 100).toFixed(1) + ' pts', hurdle: lv => lv.hurdleE, hl: 'Hurdle' }, irrU: { label: 'Project IRR', fmt: v => f.pct(v, 1), swing: v => (v * 100).toFixed(1) + ' pts', hurdle: lv => lv.hurdleU, hl: 'Hurdle' }, npvU: { label: 'NPV', fmt: v => f.money(v, 1), swing: v => f.money(v, 1), hurdle: () => 0, hl: 'Zero' } };
function pageSensitivity() {
  const lv = state.lv, o = OUTS[state.out], s = sim(lv);
  const tor = memo('tor' + state.out, lv, () => E.tornado(lv, state.out));
  const vs = memo('vs' + state.out, lv, () => E.varianceShare(s, state.out));
  const be = memo('be', lv, () => E.INPUT_KEYS.map(k => E.breakeven(lv, k)));
  const bf = bid(lv), bfU = memo('bidU', lv, () => E.bidFloor(lv, 'npvU'));
  const keys = E.INPUTS.filter(i => i.d.type !== 'discrete');
  const opt = sel => keys.map(i => `<option value="${i.key}" ${i.key === sel ? 'selected' : ''}>${esc(i.short)}</option>`).join('');
  const top3 = vs.slice(0, 3).map(t => inputBy(t.key).short.toLowerCase());
  return {
    html: head('sensitivity', 'Which assumptions decide the answer, and what price should we bid?', `The simulation puts <b>${esc(top3.join(', '))}</b> on top. Those are the numbers to diligence hardest.`,
      ['What is the lowest contract price that still earns the hurdle, and which inputs could break the case?', 'Moves inputs one, two and all at a time, solves each break-even and the bid floor price.', 'In a competitive procurement, the bid price is the decision. Bid too high and you lose; too low and you win a bad project.']) + leversBar() + `
      <div class="kpis">${kpi('Bid floor, equity', pu(bf), 'lowest price that earns ' + f.pct(lv.hurdleE, 0) + ' on equity', 'hero')}${kpi('Bid floor, project', pu(bfU), 'lowest price that earns ' + f.pct(lv.hurdleU, 1) + ' unlevered')}${kpi('Current ' + lc1(priceLabel()), pu(lv.ppa), lv.ppa >= bf ? f.money((lv.ppa - bf), 0).replace('$', '$') + ' above the floor' : 'below the floor', 'sage')}</div>
      <div class="levers noprint sec" style="background:#fff;border-color:var(--line)"><span class="lt">Measure</span><div class="seg" id="outseg">${Object.entries(OUTS).map(([k, v]) => `<button data-o="${k}" class="${k === state.out ? 'on' : ''}">${v.label}</button>`).join('')}</div></div>
      <div class="card"><h2>Tornado: one input at a time, low case to high case</h2><p class="sub">Each bar moves one assumption from its P10 to its P90.</p><div class="legend"><span><i class="sw" style="background:${C.orange}"></i>Worse than base</span><span><i class="sw" style="background:${C.blue}"></i>Better than base</span></div><div class="chart" id="ch-tor"></div>${howto('a bar that crosses the dashed line means that assumption alone can flip the decision.')}</div>
      <div class="grid g2 sec"><div class="card"><h2>Spider: how steep is each input?</h2><p class="sub">±20% around base. Click a line to highlight it.</p><div class="chart" id="ch-spi"></div></div>
        <div class="card"><h2>Share of the uncertainty</h2><p class="sub">From the simulation, all inputs at once.</p><div class="legend"><span><i class="sw" style="background:${C.blue}"></i>Higher input, higher result</span><span><i class="sw" style="background:${C.orange}"></i>Higher input, lower result</span></div><div class="chart" id="ch-vs"></div></div></div>
      <div class="card sec"><div class="sec-h"><div><h2>Two-way grid</h2><p>Each cell reruns the model; colour shows distance from the ${o.hl.toLowerCase()}.</p></div><div style="display:flex;gap:10px;flex-wrap:wrap"><label class="small">Across <select class="sel" id="hx">${opt(state.hx)}</select></label><label class="small">Down <select class="sel" id="hy">${opt(state.hy)}</select></label></div></div><div class="chart" id="ch-grid"></div></div>
      <div class="card sec"><h2>Break-even: how far can each assumption move?</h2><p class="sub">The value at which project NPV falls to zero, all else at base.</p><div class="tbl-wrap"><table class="t"><thead><tr><th>Assumption</th><th>Base</th><th>Break-even</th></tr></thead><tbody>
        ${be.map(b => { const fm = fmtIn(b.key); return `<tr><td>${esc(inputBy(b.key).label)}</td><td>${fm(b.base)}</td><td><b>${Number.isFinite(b.value) ? fm(b.value) : 'not reached'}</b></td></tr>`; }).join('')}</tbody></table></div></div>
      ${pager('sensitivity')}`,
    mount() {
      bindLevers();
      $$('#outseg button').forEach(b => b.addEventListener('click', () => { state.out = b.dataset.o; render(true); }));
      $('#hx').addEventListener('change', e => { state.hx = e.target.value; if (state.hx === state.hy) state.hy = keys.find(k => k.key !== state.hx).key; render(true); });
      $('#hy').addEventListener('change', e => { state.hy = e.target.value; if (state.hx === state.hy) state.hx = keys.find(k => k.key !== state.hy).key; render(true); });
    },
    draw() {
      K.tornado($('#ch-tor'), { rows: tor.map(t => ({ ...t, fmtIn: fmtIn(t.key) })), base: tor[0].base, fmt: o.fmt, fmtSwing: o.swing, hurdle: o.hurdle(lv), hurdleLabel: o.hl });
      const sp = memo('spi' + state.out, lv, () => E.spider(lv, state.out));
      const draw = () => K.spider($('#ch-spi'), { lines: sp, fmt: o.fmt, active: state.spiderOn, hurdle: o.hurdle(lv), hurdleLabel: o.hl, onPick: k => { state.spiderOn = k; draw(); } }); draw();
      K.hbars($('#ch-vs'), { rows: vs.map(r => ({ label: inputBy(r.key).short, v: r.share, color: r.rho < 0 ? C.orange : C.blue, note: 'rank correlation ' + r.rho.toFixed(2) })), fmt: v => f.pct(v, 0) });
      const g = memo('grid' + state.out + state.hx + state.hy, lv, () => E.grid(lv, state.hx, state.hy, 9, 7, state.out));
      K.heatmap($('#ch-grid'), { ...g, mid: o.hurdle(lv), fmt: o.fmt, fmtX: fmtIn(state.hx), fmtY: fmtIn(state.hy), xLabel: inputBy(state.hx).label, yLabel: inputBy(state.hy).label });
    },
  };
}

// ---------- risks ----------
function impact(stress, lv) { if (!stress) return null; const b = E.baseOf(lv), m0 = E.model(b, lv), m1 = E.model(stress(b), lv); return { dIrrE: m1.irrE - m0.irrE, dNpv: m1.npvU - m0.npvU }; }
function riskList() { return TX().risks.map((r, i) => ({ id: 'R' + (i + 1), title: r[0], cat: r[1], owner: r[2], L: r[3], I: r[4], rL: r[5], rI: r[6], stress: r[7], what: r[8], mit: r[9] })); }
function pageRisks() {
  const lv = state.lv, sn = stats(lv, 'npvU'), RISKS = riskList();
  const imps = Object.fromEntries(RISKS.map(r => [r.id, memo('imp' + r.id, lv, () => impact(r.stress, lv))]));
  const sorted = [...RISKS].sort((a, b) => (imps[a.id]?.dIrrE ?? 0) - (imps[b.id]?.dIrrE ?? 0));
  return {
    html: head('risks', 'What could go wrong, and what is it worth?', 'Every risk that can be modelled is priced in points of equity IRR, with an owner and a mitigation. The mitigations become the conditions in the board paper.',
      ['Which risks could break the case, and which can be fixed before committing?', 'Rates each risk before and after mitigation and reruns the model with it switched on.', 'Due diligence is about implications and mitigation, not a list of worries.']) + leversBar() + `
      <div class="kpis">${kpi('Risks tracked', RISKS.length, RISKS.filter(r => r.stress).length + ' priced in the model')}${kpi('High before mitigation', RISKS.filter(r => r.L * r.I >= 12).length, 'likelihood × impact ≥ 12')}${kpi('High after mitigation', RISKS.filter(r => r.rL * r.rI >= 12).length, 'what the board accepts', 'sage')}${kpi('NPV at risk (1 in 20)', f.money(sn.p5, 1), 'all risks together', 'hero')}</div>
      <div class="grid g12 sec"><div class="card sticky-card"><div class="sec-h" style="margin-bottom:6px"><h2>Heat map</h2><div class="seg" id="mseg"><button data-m="inherent" class="${state.matrix === 'inherent' ? 'on' : ''}">Before</button><button data-m="residual" class="${state.matrix === 'residual' ? 'on' : ''}">After</button></div></div><div class="chart" id="ch-mx"></div>${howto('top right is where the board should look; switch to "after" to see mitigations at work.')}</div>
        <div><div class="rlist">${sorted.map(r => { const im = imps[r.id]; return `<div class="risk" id="risk-${r.id}"><div class="id">${r.id}</div><div><h3>${esc(r.title)}</h3><div class="meta"><span class="tag">${esc(r.cat)}</span><span class="tag">Owner: ${esc(r.owner)}</span><span class="tag">Before ${r.L}×${r.I}</span><span class="tag">After ${r.rL}×${r.rI}</span></div><p><b>If it happens:</b> ${esc(r.what)}</p><p><b>Mitigation:</b> ${esc(r.mit)}</p></div><div class="q">${im ? `<div class="v neg">${f.pts(im.dIrrE)}</div><div class="l">equity IRR</div><div class="small">${f.moneyS(im.dNpv, 1)} NPV</div>` : '<div class="v">–</div><div class="l">not priced</div>'}</div></div>`; }).join('')}</div></div></div>
      ${pager('risks')}`,
    mount() { bindLevers(); $$('#mseg button').forEach(b => b.addEventListener('click', () => { state.matrix = b.dataset.m; this.draw(); $$('#mseg button').forEach(x => x.classList.toggle('on', x === b)); })); },
    draw() { const res = state.matrix === 'residual'; K.riskMatrix($('#ch-mx'), { risks: RISKS.map(r => ({ id: r.id, title: r.title, L: res ? r.rL : r.L, I: res ? r.rI : r.I })), onPick: id => $('#risk-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }); },
  };
}

// ---------- SWOT ----------
function pageSwot() {
  const t = TX().swot;
  const box = (k, title, cls) => `<div class="sq ${cls}"><h2><span class="l">${k}</span>${title}</h2><ul>${t[k].map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ul></div>`;
  return { html: head('swot', 'The strategic picture on one page', '', ['Does the project play to the owner\'s strengths?', 'Summarises the case and turns it into strategy.', 'A SWOT the board remembers.']) + `<div class="swot">${box('S', 'Strengths', 's')}${box('W', 'Weaknesses', 'w')}${box('O', 'Opportunities', 'o')}${box('T', 'Threats', 't')}</div>${pager('swot')}` };
}

// ---------- board ----------
function slides() {
  const lv = state.lv, sub = submitted(lv), rec = recommended(lv), mR = det(rec), dR = decide(rec), dS = decide(sub), c = CS();
  const seR = stats(rec, 'irrE'), seS = stats(sub, 'irrE'), snR = stats(rec, 'npvU');
  const tor = memo('tor' + 'irrE', rec, () => E.tornado(rec, 'irrE')).slice(0, 6);
  const top = riskList().map(r => ({ r, im: memo('imp' + r.id, rec, () => impact(r.stress, rec)) })).filter(x => x.im).sort((a, b) => a.im.dIrrE - b.im.dIrrE).slice(0, 5);
  const foot = n => `<div class="sf"><span>${esc(c.name)} · Investment committee paper · Demonstration with invented figures</span><span>${n} / 8</span></div>`;
  const cond = [`<b>${esc(c.gmpLabel)}</b> signed before construction capital is released.`, `<b>${esc(c.contractLabel)}</b> in place at ${esc(lc1(priceLabel()))} of at least <b>${pu(rec.ppa)}</b> (bid floor ${pu(bid(rec))}).`, `Debt sized on 1.40× cover; loan-to-cost no higher than ${f.pct(Math.min(rec.ltc, c.P.maxLtc), 0)}.`];
  const res = { approve: `RESOLVED that the Board approves an equity commitment of ${f.money(mR.equityIn, 1)} to ${c.name}, subject to: ${cond.map(x => x.replace(/<[^>]+>/g, '')).join(' ')}`, defer: 'RESOLVED that the Board defers and asks management to return with signed contract terms and independent cost and resource reviews.', decline: `RESOLVED that the Board declines ${c.name}.` };
  return [
    { t: 'Title', html: `<div class="slide title"><div class="sh"><div class="kick">Investment committee · for decision</div><h2>${esc(c.name)}: ${esc(c.title)}</h2><div class="sub2">Request: approve ${f.money(mR.equityIn, 1)} of equity, subject to the conditions on slide 2.</div><div class="sub2" style="font-size:.9em;margin-top:2.4em">Prepared by Tiago Costa (demonstration)</div></div>${foot(1)}</div>` },
    { t: 'Recommendation', html: `<div class="slide"><div class="sh"><div class="kick">Recommendation</div><h2>${esc(dR.verdict)}, on three conditions</h2></div><div class="sb"><div class="cols"><div><ul>${cond.map(x => `<li>${x}</li>`).join('')}</ul></div>
      <div class="tbl-wrap"><table class="t"><thead><tr><th></th><th>As submitted</th><th>Recommended</th></tr></thead><tbody><tr><td>Median equity IRR</td><td>${f.pct(seS.p50)}</td><td><b>${f.pct(seR.p50)}</b></td></tr><tr><td>Chance of destroying value</td><td>${f.pct(pLoss(sub), 0)}</td><td><b>${f.pct(pLoss(rec), 0)}</b></td></tr><tr><td>Median NPV</td><td>${f.money(stats(sub, 'npvU').p50, 1)}</td><td><b>${f.money(snR.p50, 1)}</b></td></tr><tr><td>Tests passed</td><td>${dS.passed} of 4</td><td><b>${dR.passed} of 4</b></td></tr></tbody></table></div></div></div>${foot(2)}</div>` },
    { t: 'Project and funding', html: `<div class="slide"><div class="sh"><div class="kick">The project</div><h2>${f.money(mR.total, 1)}, ${perKw(mR.total)} per kW, with a ${f.pct(c.P.itc, 0)} tax credit</h2></div><div class="sb"><div class="cols4"><div class="bk"><div class="l">Capacity</div><div class="v">${c.P.mw} MW</div><div class="n">${esc(c.tech)}</div></div><div class="bk"><div class="l">${CAP() ? 'Revenue, first year' : 'Output, first year'}</div><div class="v">${CAP() ? f.money(mR.revYear, 1) : gwh(mR.mwhYear)}</div><div class="n">${CAP() ? 'capacity and market' : 'capacity factor ' + f.pct(E.baseOf(rec).cf, 0)}</div></div><div class="bk"><div class="l">Debt sized on cover</div><div class="v">${f.money(mR.loan, 1)}</div><div class="n">${f.pct(mR.loan / mR.total, 0)} of cost</div></div><div class="bk"><div class="l">${esc(costLabel())}</div><div class="v">${cu(mR.lcoe)}</div><div class="n">vs ${costBenchLabel(mR, rec)}</div></div></div><ul>${TX().thesis.map(x => `<li>${x}</li>`).join('')}</ul></div>${foot(3)}</div>` },
    { t: 'Base case', html: `<div class="slide"><div class="sh"><div class="kick">Base case</div><h2>On plan, ${f.pct(mR.irrU)} for the project and ${f.pct(mR.irrE)} for equity</h2></div><div class="sb"><div class="chart" id="sl-cf"></div></div>${foot(4)}</div>`,
      draw: el => K.cashBars($('#sl-cf', el), { years: mR.rows.map(r => r.year), height: 250, series: [{ label: 'Capital', color: C.orange, values: mR.rows.map(r => -r.capex) }, { label: 'Tax credit', color: C.teal, values: mR.rows.map(r => r.itc) }, { label: 'Operating cash after tax', color: C.blue, values: mR.rows.map(r => r.ebitda - r.taxU) }] }) },
    { t: 'Simulation', html: `<div class="slide"><div class="sh"><div class="kick">Risk-adjusted · ${f.int(rec.trials)} simulations</div><h2>Typical equity return ${f.pct(seR.p50)}; ${f.pct(pLoss(rec), 0)} chance of falling short of the cost of capital</h2></div><div class="sb"><div class="cols" style="grid-template-columns:1.6fr 1fr"><div class="chart" id="sl-h"></div><ul><li>As submitted, the chance of destroying value is <b>${f.pct(pLoss(sub), 0)}</b>.</li><li>1-in-20 worst NPV: <b>${f.money(snR.p5, 1)}</b>.</li><li>Lowest ${esc(lc1(priceLabel()))} that earns the equity hurdle: <b>${pu(bid(rec))}</b>.</li></ul></div></div>${foot(5)}</div>`,
      draw: el => { const s = sim(rec); K.histogram($('#sl-h', el), { bins: E.histogram(s.npvU, 36, snR.p5 - (snR.p50 - snR.p5) * 0.5, snR.p95 + (snR.p95 - snR.p50) * 0.5), fmt: v => f.money(v, 0), split: 0, height: 230, markers: [{ x: 0, label: 'Zero', dash: true }] }); } },
    { t: 'What moves it', html: `<div class="slide"><div class="sh"><div class="kick">Sensitivity</div><h2>The inputs that decide the answer</h2></div><div class="sb"><div class="chart" id="sl-t"></div></div>${foot(6)}</div>`,
      draw: el => K.tornado($('#sl-t', el), { rows: tor.map(t => ({ ...t, fmtIn: fmtIn(t.key) })), base: tor[0].base, fmt: v => f.pct(v, 1), fmtSwing: v => (v * 100).toFixed(1) + ' pts', hurdle: rec.hurdleE, hurdleLabel: 'Hurdle' }) },
    { t: 'Risks', html: `<div class="slide"><div class="sh"><div class="kick">Key risks</div><h2>The risks that matter most, each with an owner and a mitigation</h2></div><div class="sb"><div class="tbl-wrap"><table class="t wrap"><thead><tr><th>Risk</th><th>Mitigation</th><th style="text-align:right">Equity IRR</th></tr></thead><tbody>${top.map(({ r, im }) => `<tr><td><b>${r.id} ${esc(r.title)}</b></td><td>${esc(r.mit.split(';')[0])}</td><td style="text-align:right"><b>${f.pts(im.dIrrE)}</b></td></tr>`).join('')}</tbody></table></div></div>${foot(7)}</div>` },
    { t: 'Decision', html: `<div class="slide"><div class="sh"><div class="kick">Decision requested</div><h2>Approve, defer or decline</h2></div><div class="sb"><div class="cols"><ul><li><b>Stage 1, now:</b> development, interconnection and permits.</li><li><b>Stage 2:</b> construction capital only once the conditions are met.</li><li><b>Reporting:</b> monthly cost-to-complete in construction; quarterly output, availability and debt cover after.</li></ul>
      <div><div class="vote noprint">${['approve', 'defer', 'decline'].map(v => `<button data-vote="${v}" class="${v} ${state.vote === v ? 'on' : ''}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div><div class="ask" style="margin-top:1em;font-size:.9em;font-weight:500" id="resol">${state.vote ? esc(res[state.vote]) : 'Choose an option to see the draft resolution.'}</div></div></div></div>${foot(8)}</div>`,
      bind: el => $$('[data-vote]', el).forEach(b => b.addEventListener('click', () => { state.vote = b.dataset.vote; store.set('vote', state.vote); $$('[data-vote]', el).forEach(x => x.classList.toggle('on', x === b)); $('#resol', el).textContent = res[state.vote]; })) },
  ];
}
function pageBoard() {
  const S = slides(); state.slide = Math.min(state.slide, S.length - 1);
  return {
    html: head('board', 'The board paper', 'Everything on the previous pages, cut to eight slides. Live: change the case, inputs or structure and the slides follow.', ['Approve, defer or decline, and on what terms?', 'Recommendation first, then evidence, risks and a draft resolution.', 'Directors decide; the analyst makes the decision clear.']) + `
      <div class="deck-bar noprint"><button class="btn" id="prev">${ico('left')}</button><span class="count" id="count"></span><button class="btn" id="next">${ico('right')}</button><button class="btn" id="full">${ico('full')}Present</button><button class="btn" id="print">${ico('print')}Save as PDF</button></div>
      <div class="thumbs noprint" id="thumbs">${S.map((s, i) => `<button data-s="${i}">${i + 1}. ${esc(s.t)}</button>`).join('')}</div><div id="deck"><div class="stage-wrap" id="stage"></div></div><div class="print-all" id="print-all"></div>${pager('board')}`,
    mount() {
      const show = () => { const s = S[state.slide]; $('#stage').innerHTML = s.html; $('#count').textContent = `${state.slide + 1} / ${S.length}`; $$('#thumbs button').forEach((b, i) => b.classList.toggle('on', i === state.slide)); s.draw && s.draw($('#stage')); s.bind && s.bind($('#stage')); };
      this._show = show;
      $('#prev').addEventListener('click', () => { state.slide = Math.max(0, state.slide - 1); show(); });
      $('#next').addEventListener('click', () => { state.slide = Math.min(S.length - 1, state.slide + 1); show(); });
      $$('#thumbs button').forEach(b => b.addEventListener('click', () => { state.slide = +b.dataset.s; show(); }));
      const exitFull = () => { $('#deck').classList.remove('deck-full'); $('.exit')?.remove(); show(); };
      keyHandler = e => { if (e.target.closest('input,select,textarea')) return; if (e.key === 'ArrowRight') { state.slide = Math.min(S.length - 1, state.slide + 1); show(); } if (e.key === 'ArrowLeft') { state.slide = Math.max(0, state.slide - 1); show(); } if (e.key === 'Escape') exitFull(); };
      $('#full').addEventListener('click', () => { $('#deck').classList.add('deck-full'); const x = document.createElement('button'); x.className = 'btn exit'; x.textContent = 'Exit (Esc)'; x.onclick = exitFull; document.body.appendChild(x); show(); });
      $('#print').addEventListener('click', () => { const pa = $('#print-all'); pa.innerHTML = S.map((s, i) => `<div data-p="${i}">${s.html}</div>`).join(''); S.forEach((s, i) => s.draw && s.draw(pa.querySelector(`[data-p="${i}"]`))); setTimeout(() => window.print(), 60); });
    },
    draw() { this._show && this._show(); },
  };
}
let keyHandler = null;

// ---------- thesis ----------
const THESIS = {
  tech: ['Solar PV', 'Small wind', 'Engine (CHP)', 'Microturbine', 'Fuel cell'],
  size: ['1,000 kW', '100 kW', '1,500 kW', '1,050 kW', '900 kW'],
  cf: [0.2118, 0.2887, 0.1654, 0.1930, 0.5041],
  cost: [3.40, 5.50, 1.90, 2.44, 5.15],
  irrWith: [0.114, 0.093, 0.167, 0.117, 0.102], irrWithout: [0.047, -0.004, 0.0754, 0.0621, -0.141],
  npv: [760389, 32500, 1409721, 753867, 389996], pay: [8, 9, 6, 9, 5], eaa: [71232, 3310, 159266, 73903, 62430],
};
function pageThesis() {
  const MAP = [['HOMER simulation to size each system for the customer\'s load', 'Capacity factor as a probability curve, not one number'], ['Payback, NPV, IRR and equivalent annual annuity per technology', 'NPV, project and equity IRR, LCOE and a bid floor price'], ['Incentives: federal ITC, MACRS depreciation, California CSI and SGIP', 'Canada\'s 30% Clean Technology ITC and accelerated CCA'], ['Net metering against a time-of-use utility tariff', 'Long-term contract price, then merchant prices'], ['Future work: sensitivity studies and Monte Carlo simulation', 'Steps 3 to 5 of this app'], ['Future work: energy storage and hybrid systems', 'The storage add-on in the solar pipeline']];
  return {
    html: `<div class="head"><div class="eyebrow">The origin · 2014</div><h1>Feasibility and Optimization of Grid-Connected Distributed Generation</h1><p class="lead">My undergraduate thesis (UFMG, May 2014, supervised by Prof. Charles Kim of Howard University, developed with HelioPower in California). It sized and valued five distributed-generation technologies for a real agricultural customer in Bakersfield, California, and compared them on payback, NPV, IRR and equivalent annual annuity at an 8% required return.</p></div>
      <div class="kpis">${kpi('Technologies compared', '5', 'solar, wind, engine, microturbine, fuel cell')}${kpi('Best option', 'Engine (CHP)', 'highest annual annuity, $159K a year', 'sage')}${kpi('Solar IRR', '11.4%', 'with incentives · 4.7% without')}${kpi('Key finding', 'Incentives decide', 'no option cleared 8% without them', 'hero')}</div>
      <div class="grid g21 sec"><div class="card thesis-ex"><h2>IRR with and without incentives</h2><p class="sub">Each technology's return against the 8% required rate, from the thesis' comparison tables.</p><div class="legend"><span><i class="sw" style="background:${C.blue}"></i>With incentives</span><span><i class="sw" style="background:${C.orange}"></i>Without incentives</span><span><i class="sw dash"></i>8% required return</span></div><div class="chart" id="ch-th"></div>
        ${howto('every bar on the right of the line cleared the hurdle. With incentives all five did; without them none did. Twelve years later, Canada\'s investment tax credits play the same role in the cases in this app.')}</div>
        <div class="card"><h2>What it concluded</h2><ul style="padding-left:18px;margin:0;display:grid;gap:8px;color:var(--ink2)"><li>All five options were acceptable with incentives: positive NPV and IRR above 8%.</li><li>The engine (CHP) gave the highest annual benefit because its equipment was cheapest.</li><li>Solar and wind barely cut demand charges, because their output varies.</li><li>Without incentives, none of the projects was feasible.</li><li><b>Future work:</b> sensitivity studies and Monte Carlo simulation, then storage and hybrid systems.</li></ul></div></div>
      <div class="card sec"><h2>The thesis results</h2><div class="tbl-wrap"><table class="t"><thead><tr><th></th>${THESIS.tech.map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>
        <tr><td>System size</td>${THESIS.size.map(v => `<td>${v}</td>`).join('')}</tr><tr><td>Capacity factor</td>${THESIS.cf.map(v => `<td>${f.pct(v, 1)}</td>`).join('')}</tr><tr><td>Installed cost ($/W)</td>${THESIS.cost.map(v => `<td>$${v.toFixed(2)}</td>`).join('')}</tr>
        <tr class="hl"><td>IRR with incentives</td>${THESIS.irrWith.map(v => `<td>${f.pct(v, 1)}</td>`).join('')}</tr><tr><td>IRR without incentives</td>${THESIS.irrWithout.map(v => `<td class="${v < 0.08 ? 'neg' : ''}">${f.pct(v, 1)}</td>`).join('')}</tr>
        <tr><td>NPV at 8%</td>${THESIS.npv.map(v => `<td>${f.money(v, 2)}</td>`).join('')}</tr><tr><td>Payback (years)</td>${THESIS.pay.map(v => `<td>${v}</td>`).join('')}</tr><tr class="sum"><td>Equivalent annual annuity</td>${THESIS.eaa.map(v => `<td>${f.money(v, 0)}</td>`).join('')}</tr></tbody></table></div>
        <p class="small mut" style="margin-top:8px">Source: Costa (2014), tables 8-24 and 8-25. US dollars, 2014. The customer is not named.</p></div>
      <div class="card sec"><h2>From the thesis to this app</h2><div class="compare"><div class="h">2014 thesis</div><div class="h">This app</div>${MAP.map(([a, b]) => `<div>${esc(a)}</div><div>${esc(b)}</div>`).join('')}</div></div>
      <div class="pager"><a href="#/board"><small>← Step 8</small><span>Board presentation</span></a><a class="next" href="#/about"><small>Who built this →</small><span>About Tiago Costa</span></a></div>`,
    draw() {
      const rows = []; THESIS.tech.forEach((t, i) => { rows.push({ label: t + ' · with', v: THESIS.irrWith[i], color: C.blue }); rows.push({ label: t + ' · without', v: THESIS.irrWithout[i], color: C.orange }); });
      const el = $('#ch-th'); const W = Math.max(320, el.clientWidth || 600), rowH = 22, m = { l: 150, r: 50, t: 10, b: 26 }, H = m.t + m.b + rowH * rows.length;
      const lo = -0.24, hi = 0.2, sx = v => m.l + (v - lo) / (hi - lo) * (W - m.l - m.r);
      let body = [-0.1, 0, 0.1, 0.2].map(t => `<line x1="${sx(t)}" x2="${sx(t)}" y1="${m.t}" y2="${H - m.b}" stroke="${C.grid}"/><text x="${sx(t)}" y="${H - 8}" class="ax" text-anchor="middle">${Math.round(t * 100)}%</text>`).join('');
      rows.forEach((r, i) => { const y = m.t + i * rowH + 4, h = rowH - 8, a = sx(Math.min(0, r.v)), b = sx(Math.max(0, r.v)); body += `<rect x="${a}" y="${y}" width="${Math.max(1, b - a)}" height="${h}" rx="2" fill="${r.color}"/><text x="${m.l - 8}" y="${y + h - 2}" class="lbl" text-anchor="end">${esc(r.label)}</text><text x="${(r.v >= 0 ? b + 4 : a - 4)}" y="${y + h - 2}" class="ax b" text-anchor="${r.v >= 0 ? 'start' : 'end'}">${f.pct(r.v, 1)}</text>`; });
      body += `<line x1="${sx(0.08)}" x2="${sx(0.08)}" y1="${m.t}" y2="${H - m.b}" stroke="${C.ink}" stroke-dasharray="4 3"/>`;
      el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Thesis IRR with and without incentives">${body}</svg>`;
    },
  };
}

// ---------- about ----------
function pageAbout() {
  const TL = [['2017 – now', 'Independent systematic trader, own capital', 'More than 20 live strategies in Canadian, US and Brazilian markets; Monte Carlo and walk-forward tests before capital goes in. In markets since 2009.'], ['2020 – now', 'Financial Director and investor, Barbi (family real-estate developer, Brazil)', 'Investment analysis, cash-flow planning and pricing of development projects.'], ['2014 – 2017', 'EDP Energias do Brasil: Distributed Generation Engineer, EDP Solar', 'Led the launch of EDP Solar as Brazil\'s net-metering rules opened distributed solar. Wrote the business plan the Executive Board approved in February 2016 (IRR and NPV against the cost of equity, sensitivities to capex, tariff and FX, sources and uses, 52-risk register) and managed an R&D project on solar plus battery storage.'], ['2014', 'EDP: Energy Trader', 'Traded and managed the risk of a $2B book of bilateral power contracts on Brazil\'s free market.'], ['2013', 'HelioPower, San Francisco: Distributed Generation Intern', 'Feasibility of distributed generation for a California customer; the basis of the thesis.'], ['2012', 'CEMIG: Risk Analysis Intern, Energy Trading', 'Integrated wind plants into Newave, the stochastic model that sets Brazil\'s power prices.'], ['2009 – 2014', 'BSc Electrical Engineering, UFMG; exchange year at Howard University', 'Power systems plus a finance block at Howard. Level I Candidate in the CFA Program (May 2027).']];
  return {
    html: `<div class="head"><div class="eyebrow">About · who built this</div><h1>Tiago Costa</h1><p class="lead">Electrical engineer, former power trader and the analyst who took EDP Solar from business plan to board approval. He has valued energy projects since his 2014 thesis and has run his own capital since 2017.${company ? ` Prepared for ${esc(company.name)}.` : ''}</p></div>
      <div class="kpis">${kpi('EDP Solar', 'Board-approved', 'business plan, Feb 2016', 'hero')}${kpi('Power trading', '$2B', 'bilateral contract book, EDP')}${kpi('Thesis', '2014', 'NPV and IRR of five DG technologies', 'sage')}${kpi('Based in', 'Waterloo, ON', 'Ontario')}</div>
      ${company && company.note ? `<div class="card sec"><h2>Why ${esc(company.name)}</h2><p>${esc(company.note)}</p></div>` : ''}
      <div class="card sec"><h2>Career</h2><div class="timeline">${TL.map(([w, t, p]) => `<div class="tl"><div class="when">${w}</div><div><h3>${esc(t)}</h3><p>${esc(p)}</p></div></div>`).join('')}</div></div>
      <div class="card sec"><h2>About this app</h2><p>Built by Tiago as a static site with no libraries: a project-finance engine with lender debt sizing, Canadian tax credits and depreciation, a correlated Monte Carlo, hand-drawn charts and a board deck, with the engine covered by automated tests. Written with an AI coding agent working under those tests. Any case can be swapped for a real project.</p><p style="margin-top:12px"><a class="btn pri" href="https://www.linkedin.com/in/tiagonbc">LinkedIn profile ${ico('arrow')}</a></p></div>
      <div class="pager"><a href="#/thesis"><small>←</small><span>The 2014 thesis</span></a><a class="next" href="#/"><small>Back to</small><span>Overview</span></a></div>`,
  };
}

// ---------- shell ----------
const ROUTES = { '': pageHome, screen: pageScreen, model: pageModel, inputs: pageInputs, simulate: pageSimulate, sensitivity: pageSensitivity, risks: pageRisks, swot: pageSwot, board: pageBoard, thesis: pageThesis, about: pageAbout };
let current = null;
function nav(id) {
  $('#steps').innerHTML = `<div class="steps-in">${STEPS.map((s, i) => `<a class="step ${s.id === id ? 'on' : ''} ${state.seen.has(s.id) ? 'seen' : ''}" href="#/${s.id}"><span class="n">${i + 1}</span><span class="si">${ico(s.icon)}</span><span class="lbl">${esc(s.title)}</span></a>`).join('')}<a class="step th ${id === 'thesis' ? 'on' : ''}" href="#/thesis"><span class="n">T</span><span class="si">${ico('thesis')}</span><span class="lbl">Thesis</span></a></div>`;
}
function chrome() {
  const pick = $('#lookpick'); if (pick) { pick.innerHTML = Object.entries(LOOKS).map(([k, L]) => `<option value="${k}" ${k === state.look ? 'selected' : ''}>${esc(L.label)}</option>`).join(''); pick.onchange = () => { applyLook(pick.value); render(true); }; }
  const cp = $('#casepick'); if (cp) { cp.innerHTML = Object.values(E.CASES).map(c => `<option value="${c.key}" ${c.key === state.case ? 'selected' : ''}>${esc(c.tech)}</option>`).join(''); cp.onchange = () => { loadCase(cp.value); render(true); }; }
  if (company) $('#notice').textContent = `Demonstration prepared for ${company.name} · hypothetical projects, invented forecasts · not affiliated with ${company.name} or any utility`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-case]'); if (b && E.CASES[b.dataset.case]) { loadCase(b.dataset.case); render(true); return; }
});
function render(keepScroll = false) {
  const id = location.hash.replace(/^#\/?/, '').split('?')[0] || '';
  const fn = ROUTES[id] || pageHome, y = window.scrollY;
  keyHandler = null;
  if (STEPS.some(s => s.id === id)) { state.seen.add(id); store.set('seen', [...state.seen]); }
  nav(id); chrome();
  current = fn();
  $('#main').innerHTML = current.html;
  document.title = CS().name + ' · Energy Investment Case Studio';
  current.mount && current.mount();
  current.draw && current.draw();
  if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => { if (state.manual?.timer) clearInterval(state.manual.timer); render(); });
document.addEventListener('keydown', e => keyHandler && keyHandler(e));
let rz, lastW = window.innerWidth;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (Math.abs(window.innerWidth - lastW) > 8) { lastW = window.innerWidth; current?.draw && current.draw(); } }, 160); });
render();
