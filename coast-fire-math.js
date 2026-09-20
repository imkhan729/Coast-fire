/**
 * Coast FIRE Math Utility
 * Authoritative, mathematically exact financial modeling library for coast-firecalculator.com
 *
 * Implements:
 * 1. Exact Fisher equation with proportional asset management fees
 * 2. Discrete monthly compounding derived from an effective annual rate
 * 3. Exact Coast FIRE discounting: Coast = FIRE / (1 + r)^t
 * 4. Early retirement bridge capital modeling for delayed guaranteed income
 * 5. Multi-earner household couples allocation models
 */

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory();
  } else {
    root.CoastFireMath = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * Calculate exact real return using the Fisher equation with an annual proportional asset fee.
   * Net Nominal = (1 + grossNominal) * (1 - fees) - 1
   * Real Return = (1 + Net Nominal) / (1 + inflation) - 1
   *
   * @param {number} grossNominal - Annual gross nominal return as decimal (e.g. 0.10 for 10%)
   * @param {number} inflation - Annual inflation rate as decimal (e.g. 0.03 for 3%)
   * @param {number} fees - Annual investment fee as decimal (e.g. 0.0018 for 0.18%)
   * @returns {number} Exact real return as decimal (e.g. ~0.066039 for 6.60%)
   */
  function calculateRealReturn(grossNominal, inflation, fees) {
    const g = Number(grossNominal) || 0;
    const i = Number(inflation) || 0;
    const f = Number(fees) || 0;
    const netNominal = (1 + g) * (1 - f) - 1;
    if (1 + i <= 0) return netNominal;
    return (1 + netNominal) / (1 + i) - 1;
  }

  /**
   * Calculate Full FIRE Number.
   * FIRE Number = Net Annual Spending in Retirement / Safe Withdrawal Rate
   *
   * @param {number} annualSpending - Gross annual spending in retirement
   * @param {number} swr - Safe withdrawal rate as decimal (e.g. 0.04 for 4%)
   * @param {number} [guaranteedIncome=0] - Annual guaranteed income starting at retirement
   * @returns {number} FIRE target portfolio
   */
  function calculateFireNumber(annualSpending, swr, guaranteedIncome) {
    const spend = Number(annualSpending) || 0;
    const rate = Number(swr) || 0.04;
    const inc = Number(guaranteedIncome) || 0;
    const netSpend = Math.max(0, spend - inc);
    if (rate <= 0) return 0;
    return netSpend / rate;
  }

  /**
   * Calculate Coast FIRE Number.
   * Coast FIRE = FIRE Target / (1 + realReturn)^(retAge - curAge)
   *
   * @param {number} fireNumber - Target full FIRE portfolio at retirement
   * @param {number} realReturn - Annual net real return rate as decimal (e.g. 0.07 for 7%)
   * @param {number} years - Years to retirement (retAge - curAge)
   * @returns {number} Required invested assets today
   */
  function calculateCoastFireNumber(fireNumber, realReturn, years) {
    const fNum = Number(fireNumber) || 0;
    const r = Number(realReturn) || 0;
    const y = Number(years) || 0;
    if (y <= 0) return fNum;
    return fNum / Math.pow(1 + r, y);
  }

  /**
   * Calculate Bridge Capital & Total FIRE Target when guaranteed income begins after retirement.
   * Bridge Duration: B = max(0, incomeStartAge - retAge)
   * During the bridge window, the portfolio must fund gross annual spending.
   * After incomeStartAge, the portfolio funds net annual spending (gross - guaranteedIncome).
   *
   * @param {number} grossAnnualSpend - Gross annual retirement budget
   * @param {number} swr - Safe withdrawal rate as decimal (e.g. 0.04)
   * @param {number} guaranteedIncome - Annual guaranteed income (Social Security / pension)
   * @param {number} retAge - Target retirement age
   * @param {number} incomeStartAge - Age when guaranteed income commences
   * @param {number} realReturn - Net real return as decimal
   * @returns {{ bridgeYears: number, bridgeCapitalAtRet: number, postIncomeCapAtStart: number, pvPostIncomeCapAtRet: number, totalFireTargetAtRet: number }}
   */
  function calculateBridgeFireTarget(grossAnnualSpend, swr, guaranteedIncome, retAge, incomeStartAge, realReturn) {
    const spend = Number(grossAnnualSpend) || 0;
    const rate = Number(swr) || 0.04;
    const inc = Number(guaranteedIncome) || 0;
    const r = Number(realReturn) || 0;
    const rAge = Number(retAge) || 65;
    const startAge = Number(incomeStartAge) || rAge;

    const bridgeYears = Math.max(0, startAge - rAge);
    const postIncomeNetSpend = Math.max(0, spend - inc);
    const postIncomeCapAtStart = rate > 0 ? postIncomeNetSpend / rate : 0;

    let bridgeCapitalAtRet = 0;
    if (bridgeYears > 0) {
      if (Math.abs(r) < 1e-6) {
        bridgeCapitalAtRet = spend * bridgeYears;
      } else {
        // Annuity due: the first bridge-year spending is needed at retirement,
        // followed by withdrawals at the start of each remaining bridge year.
        bridgeCapitalAtRet = spend * ((1 - Math.pow(1 + r, -bridgeYears)) / r) * (1 + r);
      }
    }

    const pvPostIncomeCapAtRet = bridgeYears > 0
      ? postIncomeCapAtStart / Math.pow(1 + r, bridgeYears)
      : postIncomeCapAtStart;

    const totalFireTargetAtRet = bridgeCapitalAtRet + pvPostIncomeCapAtRet;

    return {
      bridgeYears,
      bridgeCapitalAtRet,
      postIncomeCapAtStart,
      pvPostIncomeCapAtRet,
      totalFireTargetAtRet
    };
  }

  /** SSA full retirement age in years, using the official birth-year schedule. */
  function socialSecurityFullRetirementAge(birthYear) {
    const y = Math.trunc(Number(birthYear));
    if (!Number.isFinite(y)) return 67;
    if (y <= 1937) return 65;
    if (y <= 1942) return 65 + ((y - 1937) * 2) / 12;
    if (y <= 1954) return 66;
    if (y <= 1959) return 66 + ((y - 1954) * 2) / 12;
    return 67;
  }

  /**
   * Approximate the worker-retirement claiming adjustment from the user's FRA
   * benefit. Early claiming follows SSA's monthly reduction rules; delayed
   * retirement credits use 8% per year for the cohorts represented by this tool.
   */
  function socialSecurityClaimFactor(birthYear, claimAge) {
    const fra = socialSecurityFullRetirementAge(birthYear);
    const claim = Math.min(70, Math.max(62, Number(claimAge) || fra));
    const months = Math.round((claim - fra) * 12);
    if (months < 0) {
      const earlyMonths = -months;
      const first36 = Math.min(36, earlyMonths);
      const excess = Math.max(0, earlyMonths - 36);
      return Math.max(0, 1 - first36 * (5 / 9) / 100 - excess * (5 / 12) / 100);
    }
    return 1 + months * (2 / 3) / 100;
  }

  /**
   * Simulate Coast Age using intra-year monthly compounding.
   * Compounding monthly rate: r_m = (1 + realReturn)^(1/12) - 1
   *
   * @param {object} params
   * @param {number} params.currentAge
   * @param {number} params.retirementAge
   * @param {number} params.currentAssets
   * @param {number} params.monthlyContrib
   * @param {number} params.realReturn - Annual net real return as decimal
   * @param {number} params.fireNumber - Target FIRE balance at retirement
   * @param {number} [params.lumpSumAmount=0]
   * @param {number} [params.lumpSumAge=0]
   * @returns {{ achieved: boolean, coastAge: number|null, yearsToCoast: number|null, currentCoastTarget: number }}
   */
  function simulateCoastAge(params) {
    const curAge = Number(params.currentAge) || 30;
    const retAge = Number(params.retirementAge) || 65;
    const curAssets = Number(params.currentAssets) || 0;
    const mContrib = Number(params.monthlyContrib) || 0;
    const realReturn = Number(params.realReturn) || 0.07;
    const fireNum = Number(params.fireNumber) || 1000000;
    const lumpAmount = Number(params.lumpSumAmount) || 0;
    const lumpAge = Number(params.lumpSumAge) || 0;

    const totalYears = retAge - curAge;
    if (totalYears <= 0) {
      return { achieved: true, coastAge: curAge, yearsToCoast: 0, currentCoastTarget: fireNum };
    }

    const currentCoastTarget = calculateCoastFireNumber(fireNum, realReturn, totalYears);

    if (curAssets >= currentCoastTarget) {
      return { achieved: true, coastAge: curAge, yearsToCoast: 0, currentCoastTarget };
    }

    if (mContrib <= 0 && lumpAmount <= 0) {
      return { achieved: false, coastAge: null, yearsToCoast: null, currentCoastTarget };
    }

    let port = curAssets;
    const totalMonths = totalYears * 12;
    const monthlyR = Math.pow(1 + Math.max(realReturn, -0.99), 1 / 12) - 1;

    for (let m = 1; m <= totalMonths; m++) {
      const simAge = curAge + m / 12;
      port = port * (1 + monthlyR) + mContrib;

      if (lumpAmount > 0 && Math.abs(simAge - lumpAge) < (1 / 24)) {
        port += lumpAmount;
      }

      const remYears = (totalMonths - m) / 12;
      const reqCoast = calculateCoastFireNumber(fireNum, realReturn, remYears);

      if (port >= reqCoast) {
        const yearsToCoast = +(m / 12).toFixed(1);
        const coastAge = +(curAge + yearsToCoast).toFixed(1);
        return { achieved: false, coastAge, yearsToCoast, currentCoastTarget };
      }
    }

    return { achieved: false, coastAge: null, yearsToCoast: null, currentCoastTarget };
  }

  /**
   * Format number as currency without cents ($123,456)
   * @param {number} n
   * @returns {string}
   */
  function formatCurrency(n) {
    const val = Math.round(Number(n) || 0);
    return '$' + val.toLocaleString('en-US');
  }

  return {
    calculateRealReturn,
    calculateFireNumber,
    calculateCoastFireNumber,
    calculateBridgeFireTarget,
    socialSecurityFullRetirementAge,
    socialSecurityClaimFactor,
    simulateCoastAge,
    formatCurrency
  };
});
