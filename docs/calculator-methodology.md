# Calculator Methodology & Mathematical Reference

Last reviewed: 2026-09-20  
Status: post-implementation financial-accuracy correction

This is the authoritative methodology for the homepage and the Coast FIRE formula, by-age, age-cohort, couples, Social Security, and pension pages. Dollar outputs are estimates in today's purchasing power and are not guarantees.

## Shared implementation

All interactive Coast FIRE calculators load `/coast-fire-math.js`. Regression coverage is in `/tests/financial-regression.test.js` and runs with `npm test`.

## Return convention

The site models an annual fee as a proportional annual asset fee, then removes inflation with the Fisher equation:

```text
Net Nominal = (1 + Gross Nominal Return) * (1 - Fee Rate) - 1
Real Return = (1 + Net Nominal) / (1 + Inflation) - 1
```

At the homepage defaults of 10% gross nominal return, 3% inflation, and a 0.18% fee, net nominal return is 9.802% and resulting real return is 6.603883%.

Simple subtraction (`gross - inflation - fee`) is not the exact formula and must not be presented as such.

## Core formulas

```text
FIRE Target = Annual Spending / Safe Withdrawal Rate
Years = Retirement Age - Current Age
Coast FIRE Number = FIRE Target / (1 + Real Return) ^ Years
```

Static age tables use a stated 7% real return directly. For a $1,000,000 target, age 25 retiring at 65 is `$1,000,000 / 1.07^40 = $66,780` after rounding.

## Monthly contributions

Contribution simulations use discrete monthly compounding:

```text
Monthly Rate = (1 + Annual Real Return) ^ (1 / 12) - 1
Next Balance = Current Balance * (1 + Monthly Rate) + Monthly Contribution
```

This is not continuous compounding.

## Guaranteed income and bridge years

Generic homepage income is limited to lifetime income beginning at retirement. Deferred Social Security and pensions use their dedicated calculators.

For delayed income, the engine adds the present value of full spending during bridge years to the discounted post-income portfolio requirement. Bridge spending uses an annuity-due convention: the first withdrawal occurs at retirement.

## Social Security

- Users enter their own full-retirement-age SSA estimate.
- Full retirement age is derived from birth year using SSA's schedule.
- Early claiming uses SSA's monthly reductions: 5/9 of 1% for the first 36 months and 5/12 of 1% for additional months.
- Delayed credits use 2/3 of 1% per month through age 70 for the cohorts represented.
- The optional 78% setting is the 2026 OASI reserve-depletion stress scenario, not an individual prediction.
- WEP and GPO are not applied after December 2023 because the Social Security Fairness Act repealed them.

## Couples

The joint method uses household spending once. Separate calculations allocate that target between partners so allocations total 100%. Each partner retains their own age, retirement age, assets, contributions, and horizon.

## Limitations

The deterministic model does not simulate taxes, sequence-of-returns risk, benefit taxation, mortality, RMDs, healthcare shocks, legislative changes, or Monte Carlo paths. Results change when assumptions change.
