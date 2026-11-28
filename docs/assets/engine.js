// Energy Investment Case Studio - project-finance engine for generation assets. No dependencies.
// Three hypothetical cases share one model: solar, onshore wind and a small modular reactor (SMR).
// Every figure is an assumption written for this demonstration, in Canadian dollars.

export const BASE_YEAR = 2027;   // year 0 = financial close and start of construction

// ---------- random numbers and distributions ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
export function normCdf(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}
export function normInv(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  if (p <= 0) return -Infinity; if (p >= 1) return Infinity;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - pl) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
export const dist = {
  quantile(d, u) {
    if (d.type === 'normal') return d.mean + d.sd * normInv(Math.min(Math.max(u, 1e-9), 1 - 1e-9));
    if (d.type === 'tri') { const { min: a, mode: c, max: b } = d, f = (c - a) / (b - a); return u < f ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c)); }
    if (d.type === 'discrete') { let s = 0; for (let i = 0; i < d.values.length; i++) { s += d.p[i]; if (u <= s + 1e-12) return d.values[i]; } return d.values[d.values.length - 1]; }
    return d.value;
  },
  pdf(d, x) {
    if (d.type === 'normal') return Math.exp(-0.5 * ((x - d.mean) / d.sd) ** 2) / (d.sd * Math.sqrt(2 * Math.PI));
    if (d.type === 'tri') { const { min: a, mode: c, max: b } = d; if (x < a || x > b) return 0; return x <= c ? 2 * (x - a) / ((b - a) * (c - a) || 1) : 2 * (b - x) / ((b - a) * (b - c) || 1); }
    return 0;
  },
  mean(d) { if (d.type === 'normal') return d.mean; if (d.type === 'tri') return (d.min + d.mode + d.max) / 3; if (d.type === 'discrete') return d.values.reduce((s, v, i) => s + v * d.p[i], 0); return d.value; },
  base(d) { if (d.type === 'normal') return d.mean; if (d.type === 'tri') return d.mode; if (d.type === 'discrete') return d.values[d.p.indexOf(Math.max(...d.p))]; return d.value; },
  range(d) { if (d.type === 'normal') return [d.mean - 3.2 * d.sd, d.mean + 3.2 * d.sd]; if (d.type === 'tri') return [d.min, d.max]; if (d.type === 'discrete') return [Math.min(...d.values), Math.max(...d.values)]; return [d.value, d.value]; },
};

// ---------- the three cases ----------
const inp = (key, label, short, group, fmt, d, why) => ({ key, label, short, group, fmt, d, why });
export const CASES = {
  solar: {
    key: 'solar', name: 'Project Sunfield', tech: 'Solar PV', icon: 'sun',
    title: 'a 100 MW solar farm in Ontario',
    P: { mw: 100, cy: 1, life: 30, term: 20, capexKw: 1600, deg: 0.005, fom: 22, vom: 0, ppa: 96, esc: 0.01, infl: 0.025, itc: 0.30, cca: 0.50, tax: 0.265, delayCostPerMonth: 0.004, gmpPremium: 0.02, maxLtc: 0.75 },
    levers: { ltc: 0.65, contract: true, gmp: false, ppa: 96, hurdleU: 0.07, hurdleE: 0.10, trials: 5000, seed: 2027 },
    gmpLabel: 'Fixed-price EPC contract', contractLabel: '20-year IESO contract', rec: { gmp: true },
    gmpDist: { overrun: { type: 'tri', min: -0.02, mode: 0.01, max: 0.06 }, delay: { type: 'discrete', values: [0, 3, 6, 12], p: [0.7, 0.2, 0.08, 0.02] } },
    inputs: [
      inp('cf', 'Net capacity factor', 'Capacity factor', 'Resource', 'pct1', { type: 'tri', min: 0.150, mode: 0.170, max: 0.185 }, 'Share of the year the plant produces at full output, after curtailment and outages. Southern Ontario single-axis tracking: about 17%.'),
      inp('overrun', 'Construction cost overrun', 'Cost overrun', 'Build', 'pct0s', { type: 'tri', min: -0.05, mode: 0.03, max: 0.20 }, 'How far final capex lands from budget. Module and tariff swings drive the right tail.'),
      inp('delay', 'Commercial operation delay', 'Delay', 'Build', 'months', { type: 'discrete', values: [0, 3, 6, 12], p: [0.55, 0.25, 0.13, 0.07] }, 'Months commercial operation slips: interconnection, permits, equipment.'),
      inp('merchant', 'Merchant power price after the contract', 'Merchant price', 'Market', 'mwh', { type: 'normal', mean: 68, sd: 18 }, 'Price the plant earns once the 20-year contract ends, in 2027 dollars per MWh.'),
      inp('omx', 'Operating cost versus plan', 'O&M cost', 'Operations', 'x2', { type: 'tri', min: 0.90, mode: 1.00, max: 1.30 }, 'Multiplier on the planned operating and maintenance budget.'),
      inp('rate', 'Loan interest rate', 'Interest rate', 'Capital', 'pct2', { type: 'normal', mean: 0.0575, sd: 0.0075 }, 'All-in rate on the term loan, fixed at financial close.'),
      inp('degr', 'Panel degradation per year', 'Degradation', 'Resource', 'pct2', { type: 'tri', min: 0.003, mode: 0.005, max: 0.008 }, 'How much output the panels lose each year.'),
    ],
  },
  wind: {
    key: 'wind', name: 'Project Northwind', tech: 'Onshore wind', icon: 'wind',
    title: 'a 150 MW wind farm in Ontario',
    P: { mw: 150, cy: 2, life: 30, term: 20, capexKw: 2500, deg: 0.002, fom: 50, vom: 0, ppa: 90, esc: 0.01, infl: 0.025, itc: 0.30, cca: 0.50, tax: 0.265, delayCostPerMonth: 0.004, gmpPremium: 0.025, maxLtc: 0.75 },
    levers: { ltc: 0.65, contract: true, gmp: false, ppa: 90, hurdleU: 0.07, hurdleE: 0.10, trials: 5000, seed: 2027 },
    gmpLabel: 'Fixed-price turbine and EPC contract', contractLabel: '20-year IESO contract', rec: { gmp: true },
    gmpDist: { overrun: { type: 'tri', min: -0.02, mode: 0.02, max: 0.08 }, delay: { type: 'discrete', values: [0, 6, 12, 18], p: [0.65, 0.25, 0.08, 0.02] } },
    inputs: [
      inp('cf', 'Net capacity factor', 'Capacity factor', 'Resource', 'pct1', { type: 'tri', min: 0.29, mode: 0.33, max: 0.36 }, 'Long-term average output after wake losses, icing and curtailment. The resource study gives P50; the left tail is a weak wind decade.'),
      inp('overrun', 'Construction cost overrun', 'Cost overrun', 'Build', 'pct0s', { type: 'tri', min: -0.05, mode: 0.05, max: 0.25 }, 'Turbine prices, cranes and roads; a long right tail.'),
      inp('delay', 'Commercial operation delay', 'Delay', 'Build', 'months', { type: 'discrete', values: [0, 6, 12, 18], p: [0.50, 0.30, 0.14, 0.06] }, 'Months commercial operation slips: permits, community approvals, turbine delivery.'),
      inp('merchant', 'Merchant power price after the contract', 'Merchant price', 'Market', 'mwh', { type: 'normal', mean: 65, sd: 18 }, 'Price after the contract, in 2027 dollars per MWh. Wind sells more at night, so it captures a little less than average.'),
      inp('omx', 'Operating cost versus plan', 'O&M cost', 'Operations', 'x2', { type: 'tri', min: 0.90, mode: 1.00, max: 1.35 }, 'Multiplier on the service agreement and site costs; gearbox and blade repairs drive the tail.'),
      inp('rate', 'Loan interest rate', 'Interest rate', 'Capital', 'pct2', { type: 'normal', mean: 0.0575, sd: 0.0075 }, 'All-in rate on the term loan.'),
      inp('degr', 'Output loss per year', 'Degradation', 'Resource', 'pct2', { type: 'tri', min: 0.000, mode: 0.002, max: 0.005 }, 'Ageing of blades and drivetrain.'),
    ],
  },
  storage: {
    key: 'storage', name: 'Project Keystone', tech: 'Battery storage', icon: 'battery',
    title: 'a 250 MW / 1,000 MWh battery in Ontario',
    P: { mode: 'capacity', mw: 250, hours: 4, cycles: 330, rte: 0.87, capDays: 250, keepShare: 0.5, cy: 2, life: 25, term: 20, capexKw: 1650, deg: 0, fom: 30, vom: 0, ppa: 620, esc: 0.01, infl: 0.025, itc: 0.30, cca: 0.50, tax: 0.265, delayCostPerMonth: 0.004, gmpPremium: 0.02, maxLtc: 0.75,
      priceLabel: 'Capacity price', priceUnit: '/MW-business day', costUnit: '/kW-year', costLabel: 'Cost of capacity' },
    levers: { ltc: 0.65, contract: true, gmp: false, ppa: 620, hurdleU: 0.07, hurdleE: 0.10, trials: 5000, seed: 2027 },
    gmpLabel: 'Fixed-price battery supply and EPC', contractLabel: '20-year IESO capacity contract', rec: { gmp: true }, mktLabel: 'arbitrage', outLabel: 'Energy discharged',
    gmpDist: { overrun: { type: 'tri', min: -0.02, mode: 0.01, max: 0.07 }, delay: { type: 'discrete', values: [0, 3, 6, 12], p: [0.7, 0.2, 0.08, 0.02] } },
    revenue(x, lv, c) {
      const { P, k, t, op, conShare } = c;
      const capKw = P.mw * 1000 * op;
      const capRev = P.mw * op * P.capDays * x.cf * (conShare * (lv.ppa ?? P.ppa) * (1 + P.esc) ** k + (1 - conShare) * x.merchant * (1 + P.infl) ** t);
      const mwh = P.mw * P.hours * P.cycles * P.rte * (1 - x.degr) ** k * op;
      const kept = conShare * P.keepShare + (1 - conShare);
      const mktRev = mwh * x.spread * (1 + P.infl) ** t * kept;
      const rev = capRev + mktRev;
      return { mwh, rev, capRev, mktRev, price: mwh > 0 ? rev / mwh : 0, capKw };
    },
    inputs: [
      inp('cf', 'Availability', 'Availability', 'Operations', 'pct1', { type: 'tri', min: 0.93, mode: 0.97, max: 0.99 }, 'Share of contracted capacity the battery can actually deliver when called. The capacity payment falls with every outage.'),
      inp('overrun', 'Construction cost overrun', 'Cost overrun', 'Build', 'pct0s', { type: 'tri', min: -0.05, mode: 0.04, max: 0.20 }, 'Cell prices, tariffs and transformers drive the right tail.'),
      inp('delay', 'Commercial operation delay', 'Delay', 'Build', 'months', { type: 'discrete', values: [0, 3, 6, 12], p: [0.55, 0.25, 0.13, 0.07] }, 'Months commercial operation slips: connection, permits, equipment.'),
      inp('spread', 'Energy arbitrage margin', 'Arbitrage margin', 'Market', 'mwh', { type: 'normal', mean: 35, sd: 15 }, 'Average price gap captured per MWh discharged in the day-ahead and real-time markets, net of charging cost, in 2027 dollars.'),
      inp('merchant', 'Capacity price after the contract', 'Merchant capacity', 'Market', 'mwbd', { type: 'normal', mean: 350, sd: 150 }, 'What the battery earns for capacity once the 20-year contract ends, per MW-business day, in 2027 dollars.'),
      inp('omx', 'Operating and augmentation cost', 'O&M cost', 'Operations', 'x2', { type: 'tri', min: 0.90, mode: 1.00, max: 1.35 }, 'Multiplier on the service agreement and the cells added over time to hold capacity.'),
      inp('rate', 'Loan interest rate', 'Interest rate', 'Capital', 'pct2', { type: 'normal', mean: 0.0575, sd: 0.0075 }, 'All-in rate on the term loan.'),
      inp('degr', 'Energy capacity fade per year', 'Degradation', 'Operations', 'pct2', { type: 'tri', min: 0.015, mode: 0.02, max: 0.03 }, 'Usable energy lost each year; augmentation keeps the contracted MW whole, but arbitrage volume declines.'),
    ],
  },
  dr: {
    key: 'dr', name: 'Project Flexpeak', tech: 'Demand response', icon: 'pulse',
    title: 'a 100 MW demand-response aggregator in Ontario',
    P: { mode: 'capacity', mw: 100, capDays: 365, customerShare: 0.6, eventHours: 40, cy: 1, life: 15, term: 5, tenorMerchant: 5, capexKw: 120, deg: 0, fom: 15, vom: 0, ppa: 25, esc: 0.02, infl: 0.025, itc: 0, cca: 0.30, tax: 0.265, delayCostPerMonth: 0.003, gmpPremium: 0.0, maxLtc: 0.40,
      priceLabel: 'Peak-management fee', priceUnit: '/kW-year', costUnit: '/kW-year', costLabel: 'Cost per enrolled kW' },
    levers: { ltc: 0.30, contract: true, gmp: false, ppa: 25, hurdleU: 0.10, hurdleE: 0.14, trials: 5000, seed: 2027 },
    gmpLabel: 'Fixed-price enablement contracts', contractLabel: 'Class A peak-management (ICI) contracts', rec: { gmp: true }, sub: { contract: false }, subText: 'Capacity Auction only, no peak-management contracts', recText: 'with Class A peak-management contracts and fixed-price enablement', mktLabel: 'peak-management fees', outLabel: 'Load curtailed',
    gmpDist: { overrun: { type: 'tri', min: -0.03, mode: 0.0, max: 0.08 }, delay: { type: 'discrete', values: [0, 3, 6, 12], p: [0.7, 0.2, 0.08, 0.02] } },
    revenue(x, lv, c) {
      const { P, k, t, op } = c;
      const mwE = P.mw * (1 - x.degr) ** k * op;
      const capRev = mwE * P.capDays * x.cf * x.merchant * (1 + P.infl) ** t * (1 - P.customerShare);
      const mktRev = lv.contract ? mwE * 1000 * (lv.ppa ?? P.ppa) * (1 + P.esc) ** k : 0;
      const mwh = mwE * P.eventHours;
      const rev = capRev + mktRev;
      return { mwh, rev, capRev, mktRev, price: mwh > 0 ? rev / mwh : 0, capKw: mwE * 1000 };
    },
    inputs: [
      inp('cf', 'Delivered versus committed load', 'Performance', 'Operations', 'pct1', { type: 'tri', min: 0.78, mode: 0.92, max: 0.98 }, 'Share of committed MW the customers actually shed when the IESO activates them; shortfalls cost payments and penalties.'),
      inp('overrun', 'Customer enablement cost overrun', 'Enablement cost', 'Build', 'pct0s', { type: 'tri', min: -0.05, mode: 0.05, max: 0.30 }, 'Meters, controls and sales cost to sign and connect each site.'),
      inp('delay', 'Enrolment delay', 'Delay', 'Build', 'months', { type: 'discrete', values: [0, 3, 6, 12], p: [0.55, 0.25, 0.13, 0.07] }, 'Months until the full 100 MW is enrolled and qualified for the auction.'),
      inp('merchant', 'Capacity Auction clearing price', 'Auction price', 'Market', 'mwd', { type: 'normal', mean: 250, sd: 90 }, 'Average IESO Capacity Auction price per MW-day across the summer and winter commitment periods, in 2027 dollars. It is set every year, so it is the main market risk.'),
      inp('omx', 'Platform and service cost', 'Platform cost', 'Operations', 'x2', { type: 'tri', min: 0.90, mode: 1.00, max: 1.30 }, 'Software, forecasting of the five Ontario peaks, dispatch desk and customer service.'),
      inp('rate', 'Loan interest rate', 'Interest rate', 'Capital', 'pct2', { type: 'normal', mean: 0.07, sd: 0.01 }, 'Corporate loan rate; demand response carries little debt.'),
      inp('degr', 'Customer churn per year', 'Churn', 'Commercial', 'pct1', { type: 'tri', min: 0.03, mode: 0.06, max: 0.12 }, 'Share of enrolled MW lost each year to closures, process changes or competitors.'),
    ],
  },
  nuclear: {
    key: 'nuclear', name: 'Project Lakeshore', tech: 'Small modular reactor', icon: 'atom',
    title: 'a 300 MW small modular reactor',
    P: { mw: 300, cy: 5, life: 60, term: 40, capexKw: 20000, deg: 0, fom: 160, vom: 10, ppa: 200, esc: 0.02, infl: 0.025, itc: 0.15, cca: 0.10, tax: 0.265, delayCostPerMonth: 0.003, gmpPremium: 0.0, maxLtc: 0.60 },
    levers: { ltc: 0.55, contract: true, gmp: false, ppa: 200, hurdleU: 0.06, hurdleE: 0.09, trials: 3000, seed: 2027 },
    gmpLabel: 'Cost-overrun sharing with the province', contractLabel: '40-year contracted price', rec: { gmp: true, ppa: 245 },
    gmpDist: { overrun: { type: 'tri', min: 0.0, mode: 0.10, max: 0.25 }, delay: { type: 'discrete', values: [0, 12, 24, 48], p: [0.35, 0.30, 0.20, 0.15] } },
    inputs: [
      inp('cf', 'Net capacity factor', 'Capacity factor', 'Operations', 'pct1', { type: 'tri', min: 0.82, mode: 0.92, max: 0.95 }, 'Output after refuelling and outages. Canadian reactors run above 85%; a first-of-a-kind unit has more teething risk.'),
      inp('overrun', 'Construction cost overrun', 'Cost overrun', 'Build', 'pct0s', { type: 'tri', min: 0.0, mode: 0.15, max: 0.80 }, 'First-of-a-kind nuclear has the longest right tail in the energy sector.'),
      inp('delay', 'Commercial operation delay', 'Delay', 'Build', 'months', { type: 'discrete', values: [0, 12, 24, 48], p: [0.35, 0.30, 0.20, 0.15] }, 'Months the in-service date slips: licensing, supply chain, commissioning.'),
      inp('merchant', 'Power price after the contract', 'Merchant price', 'Market', 'mwh', { type: 'normal', mean: 80, sd: 20 }, 'Price after year 40, in 2027 dollars per MWh. Far in the future, so it barely moves the value today.'),
      inp('omx', 'Operating cost versus plan', 'O&M cost', 'Operations', 'x2', { type: 'tri', min: 0.90, mode: 1.00, max: 1.40 }, 'Staffing, security and fuel versus the budget.'),
      inp('rate', 'Loan interest rate', 'Interest rate', 'Capital', 'pct2', { type: 'normal', mean: 0.045, sd: 0.0075 }, 'Blended rate, assuming part public, lower-cost financing.'),
      inp('degr', 'Output loss per year', 'Degradation', 'Operations', 'pct2', { type: 'tri', min: 0.0, mode: 0.0, max: 0.002 }, 'Nuclear output barely declines with age; kept for completeness.'),
    ],
  },
};
export const CORR = [
  ['overrun', 'delay', 0.50, 'Projects that run late usually also run over budget'],
  ['rate', 'merchant', 0.20, 'Higher rates and higher power prices tend to come with inflation'],
  ['cf', 'degr', -0.20, 'Sites that degrade faster also tend to underperform'],
  ['spread', 'merchant', 0.30, 'Tight markets raise both arbitrage spreads and capacity prices'],
];

// ---------- current case (mutable, like the hotel engine) ----------
export let CASE = CASES.solar;
export const INPUTS = [];
export let INPUT_KEYS = [];
let L_CHOL = [];
export function setCase(key) {
  CASE = CASES[key] || CASES.solar;
  INPUTS.length = 0; CASE.inputs.forEach(i => INPUTS.push(i));
  INPUT_KEYS = INPUTS.map(i => i.key);
  L_CHOL = cholesky(corrMatrix());
  return CASE;
}
export function defaultLevers(key = CASE.key) { return { ...CASES[key].levers }; }

export function baseInputs() { const x = {}; for (const i of INPUTS) x[i.key] = dist.base(i.d); return x; }
export function effectiveInputs(lv) {
  return INPUTS.map(i => (lv.gmp && CASE.gmpDist[i.key] ? { ...i, d: CASE.gmpDist[i.key] } : i));
}

// ---------- finance helpers ----------
export function irr(cfs) {
  // Scan from high to low rates for the first sign change (the economically relevant root), then bisect.
  const f = r => cfs.reduce((s, c, t) => s + c / (1 + r) ** t, 0);
  const grid = [1.5, 1.0, 0.7, 0.5, 0.35, 0.25, 0.18, 0.12, 0.08, 0.05, 0.02, 0, -0.03, -0.07, -0.12, -0.2, -0.3, -0.45, -0.6, -0.75, -0.9, -0.99];
  let prev = grid[0], fprev = f(prev);
  for (let i = 1; i < grid.length; i++) {
    const r = grid[i], fr = f(r);
    if (fprev === 0) return prev;
    if (fprev * fr < 0) {
      let hi = prev, lo = r, fhi = fprev;
      for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2, fm = f(m); if (Math.abs(fm) < 1e-3) return m; if (fhi * fm < 0) { lo = m; } else { hi = m; fhi = fm; } }
      return (lo + hi) / 2;
    }
    prev = r; fprev = fr;
  }
  return cfs.some(c => c > 0) ? NaN : -1;   // nothing ever comes back: a total loss
}
export const npv = (r, cfs) => cfs.reduce((s, c, t) => s + c / (1 + r) ** t, 0);
const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

// ---------- revenue: energy (MWh x price) by default; capacity cases supply their own ----------
function energyRevenue(x, lv, c) {
  const { P, k, t, op, conShare } = c;
  const mwh = P.mw * 8760 * x.cf * (1 - x.degr) ** k * op;
  const price = conShare * (lv.ppa ?? P.ppa) * (1 + P.esc) ** k + (1 - conShare) * x.merchant * (1 + P.infl) ** t;
  return { mwh, rev: mwh * price, price, capKw: P.mw * 1000 * op };
}

// ---------- the project model ----------
export function model(x, lv, detail = false) {
  const P = CASE.P, cy = P.cy;
  const kw = P.mw * 1000;
  const prem = lv.gmp ? 1 + P.gmpPremium : 1;
  const budget = kw * P.capexKw * prem;
  const build = budget * (1 + x.overrun);
  const delayCost = kw * P.capexKw * P.delayCostPerMonth * x.delay;
  const total = build + delayCost;
  const cod = cy + x.delay / 12;                      // commercial operation date, in years from close
  const T = Math.ceil(cy + P.life + 4.0001);          // horizon long enough for the longest delay
  const capex = new Array(T).fill(0);
  for (let t = 0; t < cy; t++) capex[t] = build / cy;
  capex[Math.min(T - 1, Math.floor(cod) - (Number.isInteger(cod) ? 1 : 0))] += delayCost;
  const itcAmt = P.itc * total;
  const itcYear = Math.min(T - 1, Math.ceil(cod));

  // debt: sized as the lower of loan-to-cost and what planned cash flow supports at the target cover,
  // drawn with capex, interest capitalised to COD, then a level annuity over the contract term.
  const tenor = Math.min(lv.contract ? P.term : (P.tenorMerchant || 15), P.life - 2);
  const cap = debtCapacity(lv, tenor, x.rate);
  const ltcEff = Math.min(lv.ltc, cap / total);
  const draw = capex.map(c => c * ltcEff);
  let bal = 0, capInt = 0;
  for (let t = 0; t < Math.ceil(cod); t++) {
    const frac = Math.min(1, cod - t);
    const intr = (bal + draw[t] / 2) * x.rate * frac;
    bal += draw[t] + intr; capInt += intr;
  }
  const loan = draw.reduce((s, v) => s + v, 0);
  const pmt = bal > 0 ? bal * x.rate / (1 - (1 + x.rate) ** -tenor) : 0;
  let debtYears = 0;

  let ucc = total - itcAmt, lossU = 0, lossE = 0;
  const cfU = new Array(T).fill(0), cfE = new Array(T).fill(0), rows = [];
  let minDscr = Infinity, pvCost = 0, pvMwh = 0, shut = false;
  const disc = t => (1 + lv.hurdleU) ** -t;
  for (let t = 0; t < T; t++) {
    const op = overlap(t, t + 1, cod, cod + P.life);
    const con = lv.contract ? overlap(t, t + 1, cod, cod + P.term) : 0;
    const k = Math.max(0, t + 0.5 - cod);              // operating age
    const conShare = op > 0 ? con / op : 0;
    const rv = (CASE.revenue || energyRevenue)(x, lv, { P, k, t, op, conShare });
    let { mwh, rev, price } = rv;
    let opex = (kw * P.fom * op + mwh * P.vom) * x.omx * (1 + P.infl) ** t;
    // abandonment option: once operating cash flow turns negative after start-up, the owner shuts the asset down
    if (shut || (op > 0.99 && t > Math.ceil(cod) && rev - opex < 0)) { shut = true; mwh = 0; rev = 0; opex = 0; rv.capRev = 0; rv.mktRev = 0; rv.capKw = 0; }
    const ebitda = rev - opex;
    // tax depreciation starts at COD (declining balance)
    const cca = op > 0 ? ucc * P.cca * Math.min(1, op * 2) : 0; ucc -= cca;
    let interest = 0, princ = 0;
    if (t >= Math.ceil(cod) && bal > 1 && debtYears < tenor) { interest = bal * x.rate; princ = Math.min(bal, pmt - interest); debtYears++; }
    const ds = interest + princ;
    let tiU = ebitda - cca - lossU; lossU = tiU < 0 ? -tiU : 0; const taxU = Math.max(0, tiU) * P.tax;
    let tiE = ebitda - cca - interest - lossE; lossE = tiE < 0 ? -tiE : 0; const taxE = Math.max(0, tiE) * P.tax;
    const itc = t === itcYear ? itcAmt : 0;
    cfU[t] = -capex[t] + itc + ebitda - taxU;
    cfE[t] = -(capex[t] - draw[t]) + itc + ebitda - ds - taxE;
    const dscr = ds > 0 ? ebitda / ds : NaN;
    if (ds > 0 && op > 0.99 && Number.isFinite(dscr)) minDscr = Math.min(minDscr, dscr);
    pvCost += (capex[t] - itc + opex + taxU) * disc(t); pvMwh += (P.mode === 'capacity' ? rv.capKw : mwh) * disc(t);
    if (detail) rows.push({ year: BASE_YEAR + t, op, mwh, price, rev, capRev: rv.capRev || 0, mktRev: rv.mktRev ?? rev, capKw: rv.capKw || 0, opex, ebitda, cca, interest, princ, ds, taxU, taxE, itc, capex: capex[t], dscr, bal: bal - princ });
    bal -= princ;
  }
  const irrU = irr(cfU), irrE = irr(cfE);
  const equityIn = cfE.reduce((s, v) => s + Math.max(0, -v), 0);
  const equityOut = cfE.reduce((s, v) => s + Math.max(0, v), 0);
  const firstFull = Math.ceil(cod) + 1;
  const out = {
    irrU, irrE, npvU: npv(lv.hurdleU, cfU), npvE: npv(lv.hurdleE, cfE),
    total, budget, build, delayCost, itcAmt, loan, capInt, equityIn, ltcEff, debtSized: ltcEff < lv.ltc - 1e-6,
    multiple: equityIn > 0 ? equityOut / equityIn : NaN,
    minDscr: minDscr === Infinity ? NaN : minDscr,
    lcoe: pvMwh > 0 ? pvCost / pvMwh : NaN,
    cod, T,
  };
  if (detail) {
    const fr = rows[Math.min(firstFull, rows.length - 1)];
    Object.assign(out, { rows, cfU, cfE, capex, years: rows.map(r => r.year), firstYear: fr, yoc: fr.ebitda / total, mwhYear: fr.mwh, revYear: fr.rev, ebitdaYear: fr.ebitda });
  }
  return out;
}

// Debt the lenders would size: planned (base-case) first-year cash flow / target cover, as a level annuity.
// Sized once per structure from the plan, not from each trial, the way lenders size at financial close.
const DSCR_TARGET = 1.40;
const capCache = new Map();
function debtCapacity(lv, tenor, rate) {
  const k = CASE.key + '|' + lv.contract + '|' + lv.gmp + '|' + tenor + '|' + (lv.ppa ?? CASE.P.ppa) + '|' + rate.toFixed(4);
  if (capCache.has(k)) return capCache.get(k);
  const P = CASE.P, b = {};
  for (const i of INPUTS) b[i.key] = dist.base(i.d);
  const kw = P.mw * 1000;
  const rv = (CASE.revenue || energyRevenue)(b, lv, { P, k: 0, t: P.cy, op: 1, conShare: lv.contract ? 1 : 0 });
  const ebitda = rv.rev - (kw * P.fom + rv.mwh * P.vom) * b.omx;
  const ds = ebitda / DSCR_TARGET;
  const capacity = ds * (1 - (1 + rate) ** -tenor) / rate;
  if (capCache.size > 200) capCache.clear();
  capCache.set(k, capacity);
  return capacity;
}

export function npvParts(m, lv) {
  const d = t => (1 + lv.hurdleU) ** -t;
  let capexPV = 0, itcPV = 0, opsPV = 0, taxPV = 0;
  m.rows.forEach((r, t) => { capexPV -= r.capex * d(t); itcPV += r.itc * d(t); opsPV += r.ebitda * d(t); taxPV -= r.taxU * d(t); });
  return [
    { label: 'Build cost', v: capexPV },
    { label: 'Investment tax credit', v: itcPV },
    { label: 'Operating cash flow', v: opsPV },
    { label: 'Income tax', v: taxPV },
  ];
}

// ---------- Monte Carlo ----------
function cholesky(A) {
  const n = A.length, L = A.map(() => new Array(n).fill(0));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j][j]; }
  return L;
}
export function corrMatrix() {
  const A = INPUT_KEYS.map((_, i) => INPUT_KEYS.map((_, j) => (i === j ? 1 : 0)));
  for (const [a, b, rho] of CORR) { const i = INPUT_KEYS.indexOf(a), j = INPUT_KEYS.indexOf(b); if (i >= 0 && j >= 0) A[i][j] = A[j][i] = rho; }
  return A;
}
export function draw(r, inputs) {
  const e = INPUT_KEYS.map(() => gauss(r));
  const z = L_CHOL.map(row => row.reduce((s, l, k) => s + l * e[k], 0));
  const x = {}, u = {};
  inputs.forEach((ip, i) => { u[ip.key] = normCdf(z[i]); x[ip.key] = dist.quantile(ip.d, u[ip.key]); });
  return { x, u };
}
export function simulate(lv, n = lv.trials, seed = lv.seed) {
  const r = rng(seed), inputs = effectiveInputs(lv);
  const keys = ['irrU', 'irrE', 'npvU', 'npvE', 'multiple', 'minDscr', 'lcoe', 'total'];
  const out = { n, x: {} };
  keys.forEach(k => { out[k] = new Float64Array(n); });
  INPUT_KEYS.forEach(k => { out.x[k] = new Float64Array(n); });
  for (let s = 0; s < n; s++) {
    const { x } = draw(r, inputs), m = model(x, lv);
    INPUT_KEYS.forEach(k => { out.x[k][s] = x[k]; });
    keys.forEach(k => { out[k][s] = m[k]; });
  }
  return out;
}

// ---------- statistics ----------
export function sorted(a) { return Float64Array.from(a).filter(v => Number.isFinite(v)).sort(); }
export function quantile(s, p) { if (!s.length) return NaN; const h = (s.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h); return s[lo] + (s[hi] - s[lo]) * (h - lo); }
export function mean(a) { let s = 0, n = 0; for (const v of a) if (Number.isFinite(v)) { s += v; n++; } return s / n; }
export function sd(a) { const m = mean(a); let s = 0, n = 0; for (const v of a) if (Number.isFinite(v)) { s += (v - m) ** 2; n++; } return Math.sqrt(s / (n - 1)); }
export function probBelow(a, k) { let c = 0, n = 0; for (const v of a) if (Number.isFinite(v)) { n++; if (v < k) c++; } return n ? c / n : NaN; }
export function summary(a) {
  const s = sorted(a), k = Math.max(1, Math.floor(s.length * 0.05)); let t = 0; for (let i = 0; i < k; i++) t += s[i];
  return { mean: mean(s), sd: sd(s), p5: quantile(s, 0.05), p10: quantile(s, 0.1), p50: quantile(s, 0.5), p90: quantile(s, 0.9), p95: quantile(s, 0.95), min: s[0], max: s[s.length - 1], n: s.length, es5: t / k };
}
export function histogram(a, bins, lo, hi) {
  const s = sorted(a); lo = lo ?? s[0]; hi = hi ?? s[s.length - 1];
  const w = (hi - lo) / bins, c = new Array(bins).fill(0);
  for (const v of s) c[Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / w)))]++;
  return c.map((n, i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, c: n, f: n / s.length }));
}
function ranks(a) { const idx = Array.from(a, (v, i) => i).sort((i, j) => a[i] - a[j]); const r = new Float64Array(a.length); let i = 0; while (i < idx.length) { let j = i; while (j + 1 < idx.length && a[idx[j + 1]] === a[idx[i]]) j++; const rk = (i + j) / 2; for (let k = i; k <= j; k++) r[idx[k]] = rk; i = j + 1; } return r; }
export function spearman(a, b) {
  const keep = []; for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && Number.isFinite(b[i])) keep.push(i);
  const ra = ranks(Float64Array.from(keep, i => a[i])), rb = ranks(Float64Array.from(keep, i => b[i]));
  const ma = mean(ra), mb = mean(rb); let n = 0, da = 0, db = 0;
  for (let i = 0; i < ra.length; i++) { n += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2; }
  return n / Math.sqrt(da * db);
}
export function varianceShare(sim, outKey = 'irrE') {
  const rows = INPUT_KEYS.map(k => ({ key: k, rho: spearman(sim.x[k], sim[outKey]) }));
  const tot = rows.reduce((s, r) => s + r.rho * r.rho, 0);
  return rows.map(r => ({ ...r, share: r.rho * r.rho / tot })).sort((a, b) => b.share - a.share);
}

// ---------- deterministic sensitivity ----------
function baseFor(lv) { const b = {}; for (const i of effectiveInputs(lv)) b[i.key] = dist.base(i.d); return b; }
export function baseOf(lv) { return baseFor(lv); }
export function tornado(lv, outKey = 'irrE') {
  const b = baseFor(lv), base = model(b, lv)[outKey];
  return effectiveInputs(lv).map(i => {
    const lo = dist.quantile(i.d, 0.1), hi = dist.quantile(i.d, 0.9);
    const vLo = model({ ...b, [i.key]: lo }, lv)[outKey], vHi = model({ ...b, [i.key]: hi }, lv)[outKey];
    return { key: i.key, label: i.short, lo, hi, vLo, vHi, base, swing: Math.abs(vHi - vLo) };
  }).sort((a, c) => c.swing - a.swing);
}
export function spider(lv, outKey = 'irrE', steps = [-0.2, -0.1, 0, 0.1, 0.2]) {
  const b = baseFor(lv);
  return effectiveInputs(lv).filter(i => ['cf', 'merchant', 'spread', 'omx', 'rate'].includes(i.key)).map(i => ({ key: i.key, label: i.short, pts: steps.map(s => ({ s, v: model({ ...b, [i.key]: b[i.key] * (1 + s) }, lv)[outKey] })) }))
    .concat([{ key: 'capex', label: 'Build cost', pts: steps.map(s => ({ s, v: model({ ...b, overrun: (1 + b.overrun) * (1 + s) - 1 }, lv)[outKey] })) }]);
}
export function grid(lv, kx, ky, nx = 9, ny = 7, outKey = 'irrE') {
  const inputs = effectiveInputs(lv), b = baseFor(lv);
  const ix = inputs.find(i => i.key === kx), iy = inputs.find(i => i.key === ky);
  const xs = Array.from({ length: nx }, (_, k) => dist.quantile(ix.d, 0.05 + 0.9 * k / (nx - 1)));
  const ys = Array.from({ length: ny }, (_, k) => dist.quantile(iy.d, 0.05 + 0.9 * k / (ny - 1)));
  return { xs, ys, z: ys.map(y => xs.map(x => model({ ...b, [kx]: x, [ky]: y }, lv)[outKey])), base: model(b, lv)[outKey], bx: b[kx], by: b[ky] };
}
export function breakeven(lv, key, outKey = 'npvU') {
  const b = baseFor(lv), base = b[key];
  const spans = { cf: [0.03, 0.999], overrun: [-0.5, 6], delay: [0, 120], merchant: [-200, 3000], spread: [-100, 400], omx: [0.2, 10], rate: [0.005, 0.3], degr: [0, 0.5] };
  const f = v => model({ ...b, [key]: v }, lv)[outKey];
  let [lo, hi] = spans[key], flo = f(lo), fhi = f(hi);
  if (flo * fhi > 0) return { key, base, value: NaN };
  for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2, fm = f(m); if (flo * fm <= 0) { hi = m; fhi = fm; } else { lo = m; flo = fm; } }
  return { key, base, value: (lo + hi) / 2 };
}
// Contract price at which equity just earns its hurdle (the bid floor).
export function bidFloor(lv, outKey = 'npvE') {
  const b = baseFor(lv);
  let lo = 10, hi = 600;
  const f = p => model(b, { ...lv, ppa: p })[outKey];
  for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

export function decision(sim, lv) {
  const e = summary(sim.irrE), d = summary(sim.minDscr), pLoss = probBelow(sim.npvU, 0);
  const checks = [
    { label: 'Typical equity return beats the hurdle', test: `Median equity IRR ≥ ${(lv.hurdleE * 100).toFixed(0)}%`, value: e.p50, ok: e.p50 >= lv.hurdleE, fmt: 'pct1' },
    { label: 'Value is created more often than not', test: 'Chance the project destroys value ≤ 30%', value: pLoss, ok: pLoss <= 0.30, fmt: 'pct0' },
    { label: 'Lenders stay covered in a bad year', test: 'Debt cover in a 1-in-10 bad case ≥ 1.10× (cash lock-up)', value: d.p10, ok: !(lv.ltc > 0) || d.p10 >= 1.1, fmt: 'x2' },
    { label: 'Leverage within policy', test: `Loan-to-cost ≤ ${Math.round(CASE.P.maxLtc * 100)}%`, value: lv.ltc, ok: lv.ltc <= CASE.P.maxLtc, fmt: 'pct0' },
  ];
  const passed = checks.filter(c => c.ok).length;
  const verdict = passed === 4 ? 'Approve' : passed === 3 ? 'Approve with conditions' : 'Do not approve as proposed';
  return { checks, passed, verdict, tone: passed === 4 ? 'good' : passed === 3 ? 'warn' : 'bad', pLoss };
}

setCase('solar');
