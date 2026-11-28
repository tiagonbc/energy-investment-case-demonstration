# Energy Investment Case Studio

Five hypothetical Ontario energy investment cases, worked from screening to a board decision by Tiago Costa:
- **Project Sunfield:** 100 MW solar on a 20-year contract
- **Project Northwind:** 150 MW onshore wind
- **Project Keystone:** 250 MW / 1,000 MWh battery. Revenue is an IESO-style capacity contract (per MW-business day) plus day-ahead and real-time arbitrage after Market Renewal.
- **Project Flexpeak:** 100 MW demand-response aggregator. Revenue is the IESO Capacity Auction (summer and winter) plus fees for helping Class A customers avoid the five peak hours that set their Global Adjustment (ICI).
- **Project Lakeshore:** 300 MW small modular reactor

Each case has the same eight steps:
1. Screen
2. Project-finance model, with debt sized on cash-flow cover, the investment tax credit and accelerated depreciation
3. Input distributions
4. Monte Carlo
5. Sensitivity and the bid floor price
6. Risks
7. SWOT
8. Board deck

A **Thesis** page summarises his 2014 thesis, *Feasibility and Optimization of Grid-Connected Distributed Generation* (UFMG / Howard University). The thesis ends by recommending Monte Carlo analysis and storage as future work; this app is that next step.

**Links:**
- `?case=solar|wind|storage|dr|nuclear` picks the case.
- `?look=bench|modern|excel|original` picks the design.
- `?co=<key>` opens a company version.

Every project, cost and forecast is invented. Tax-credit treatment is an assumption, not advice. Not affiliated with any utility, developer or agency.

## Run and test

    python -m http.server 8803 --directory docs
    node --test tests/engine.test.mjs
