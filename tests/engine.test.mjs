// Energy engine tests. Run: node --test tests/engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../docs/assets/engine.js';
const close = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m ?? ''} expected ${b} ± ${tol}, got ${a}`);

test('IRR and NPV agree', () => { const cf = [-100, 10, 10, 10, 120]; close(E.npv(E.irr(cf), cf), 0, 1e-2); close(E.irr([-100, 110]), 0.10, 1e-4); });

for (const k of ['solar', 'wind', 'storage', 'dr', 'nuclear']) {
  test(`${k}: sources equal uses and debt respects the cap`, () => {
    E.setCase(k); const lv = E.defaultLevers(k), m = E.model(E.baseOf(lv), lv, true);
    close(m.capex.reduce((s, v) => s + v, 0), m.total, 1);
    assert.ok(m.loan <= lv.ltc * m.total + 1, 'loan within loan-to-cost');
    assert.ok(Math.abs(m.itcAmt - E.CASE.P.itc * m.total) < 1);
  });
  test(`${k}: base debt cover sits near the 1.40x sizing target or above`, () => {
    E.setCase(k); const lv = E.defaultLevers(k), m = E.model(E.baseOf(lv), lv, true);
    assert.ok(m.minDscr > 1.25, `min DSCR ${m.minDscr}`);
  });
  test(`${k}: monotonic responses`, () => {
    E.setCase(k); const lv = E.defaultLevers(k), b = E.baseOf(lv), irr = x => E.model({ ...b, ...x }, lv).irrU;
    assert.ok(irr({ cf: b.cf * 1.1 }) > irr({ cf: b.cf * 0.9 }), 'more output, more return');
    assert.ok(irr({ overrun: 0.3 }) < irr({ overrun: 0 }), 'overrun lowers return');
    assert.ok(irr({ delay: 12 }) < irr({ delay: 0 }), 'delay lowers return');
    assert.ok(E.model(b, { ...lv, ppa: lv.ppa * 1.1 }).irrU > E.model(b, lv).irrU, 'higher price, higher return');
  });
  test(`${k}: bid floor makes equity NPV zero`, () => {
    E.setCase(k); const lv = E.defaultLevers(k), p = E.bidFloor(lv), b = E.baseOf(lv);
    const scale = Math.abs(E.model(b, lv).total);
    close(E.model(b, { ...lv, ppa: p }).npvE / scale, 0, 1e-3);
  });
  test(`${k}: simulation is seeded and the recommended structure beats as-submitted`, () => {
    E.setCase(k); const lv = E.defaultLevers(k);
    const a = E.simulate(lv, 400, 5), b = E.simulate(lv, 400, 5);
    assert.deepEqual(Array.from(a.npvU), Array.from(b.npvU));
    const rec = { ...lv, ...E.CASE.rec };
    assert.ok(E.probBelow(E.simulate(rec, 1500, 9).npvU, 0) < E.probBelow(E.simulate(lv, 1500, 9).npvU, 0));
  });
}
test('solar and wind recommended structures pass; nuclear needs the higher price', () => {
  for (const k of ['solar', 'wind']) { E.setCase(k); const lv = { ...E.defaultLevers(k), ...E.CASE.rec }; assert.equal(E.decision(E.simulate(lv), lv).verdict, 'Approve', k); }
  E.setCase('nuclear'); const sub = E.defaultLevers('nuclear');
  assert.notEqual(E.decision(E.simulate(sub), sub).verdict, 'Approve');
});
test('storage: recommended passes; capacity revenue dominates', () => {
  E.setCase('storage'); const lv = { ...E.defaultLevers('storage'), ...E.CASE.rec };
  assert.equal(E.decision(E.simulate(lv), lv).verdict, 'Approve');
  const m = E.model(E.baseOf(lv), lv, true); assert.ok(m.firstYear.capRev > m.firstYear.mktRev);
});
test('demand response: auction-only fails, peak-management contracts pass', () => {
  E.setCase('dr'); const sub = { ...E.defaultLevers('dr'), ...E.CASE.sub }, rec = { ...E.defaultLevers('dr'), ...E.CASE.rec, contract: true };
  assert.notEqual(E.decision(E.simulate(sub), sub).verdict, 'Approve');
  assert.equal(E.decision(E.simulate(rec), rec).verdict, 'Approve');
});
test('correlations achieved', () => { E.setCase('solar'); const s = E.simulate(E.defaultLevers('solar'), 4000, 3); close(E.spearman(s.x.rate, s.x.merchant), 0.2, 0.06); });
