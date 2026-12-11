const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../coast-fire-math.js');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const rounded = value => Math.round(value);

test('canonical 7% Coast FIRE values match every required age regression', () => {
  const expectedAt65 = new Map([[25, 66780], [30, 93663], [35, 131367]]);
  for (const [age, expected] of expectedAt65) {
    assert.equal(rounded(M.calculateCoastFireNumber(1_000_000, 0.07, 65 - age)), expected);
  }
  assert.equal(rounded(M.calculateCoastFireNumber(1_000_000, 0.07, 60 - 50)), 508349);
});

test('zero contributions and zero guaranteed income preserve the base target', () => {
  const fire = M.calculateFireNumber(60_000, 0.04, 0);
  assert.equal(fire, 1_500_000);
  const simulation = M.simulateCoastAge({
    currentAge: 35, retirementAge: 65, currentAssets: 0, monthlyContrib: 0,
    realReturn: 0.07, fireNumber: fire
  });
  assert.equal(simulation.coastAge, null);
});

test('income beginning at retirement has no bridge and offsets spending once', () => {
  const result = M.calculateBridgeFireTarget(60_000, 0.04, 24_000, 65, 65, 0.07);
  assert.equal(result.bridgeYears, 0);
  assert.equal(result.bridgeCapitalAtRet, 0);
  assert.equal(result.totalFireTargetAtRet, 900_000);
});

test('income beginning after retirement reserves bridge capital', () => {
  const delayed = M.calculateBridgeFireTarget(60_000, 0.04, 24_000, 60, 67, 0.07);
  const immediate = M.calculateBridgeFireTarget(60_000, 0.04, 24_000, 60, 60, 0.07);
  assert.equal(delayed.bridgeYears, 7);
  assert.ok(delayed.bridgeCapitalAtRet > 0);
  assert.ok(delayed.totalFireTargetAtRet > immediate.totalFireTargetAtRet);
});

test('pension bridge period uses the same delayed-income engine', () => {
  const pension = M.calculateBridgeFireTarget(70_000, 0.04, 27_000, 55, 60, 0.06);
  assert.equal(pension.bridgeYears, 5);
  assert.ok(pension.totalFireTargetAtRet > pension.postIncomeCapAtStart / Math.pow(1.06, 5));
});

test('Social Security cohort and delayed start are derived from birth year', () => {
  assert.equal(M.socialSecurityFullRetirementAge(1960), 67);
  assert.equal(M.socialSecurityClaimFactor(1960, 62).toFixed(2), '0.70');
  assert.equal(M.socialSecurityClaimFactor(1960, 70).toFixed(2), '1.24');
  assert.equal(M.socialSecurityFullRetirementAge(1955).toFixed(2), '66.17');
});

test('different couples ages and retirement ages retain separate horizons and one spending allocation', () => {
  const householdSpend = 80_000;
  const p1Spend = householdSpend * 0.6;
  const p2Spend = householdSpend * 0.4;
  const p1Fire = M.calculateFireNumber(p1Spend, 0.04, 0);
  const p2Fire = M.calculateFireNumber(p2Spend, 0.04, 0);
  assert.equal(p1Fire + p2Fire, M.calculateFireNumber(householdSpend, 0.04, 0));
  const p1 = M.calculateCoastFireNumber(p1Fire, 0.07, 62 - 34);
  const p2 = M.calculateCoastFireNumber(p2Fire, 0.07, 67 - 32);
  assert.notEqual(rounded(p1), rounded(p2));
});

test('by-age table and age-page article examples match the shared formula', () => {
  const byAge = read('coast-fire-number-by-age.html');
  // By-age tables use the site-default real return: 8% nominal, 2.7% inflation, 0.10% fees.
  const defaultReal = M.calculateRealReturn(0.08, 0.027, 0.001);
  for (const [age, retire] of [[30, 60], [25, 65], [25, 70], [50, 60], [55, 60]]) {
    const value = M.formatCurrency(M.calculateCoastFireNumber(1_000_000, defaultReal, retire - age));
    assert.ok(byAge.includes(value), `missing ${value} from by-age table`);
  }
  // Homepage static default scenario must match the shared math.
  const home = read('index.html');
  assert.ok(home.includes(M.formatCurrency(M.calculateCoastFireNumber(1_250_000, defaultReal, 35))));
  assert.ok(home.includes('G-58W8RE8J4X') || read('site.js').includes('G-58W8RE8J4X'));
  for (const age of [25, 30, 35, 40, 45, 50]) {
    const html = read(`coast-fire-at-${age}.html`);
    const expected = M.formatCurrency(M.calculateCoastFireNumber(1_500_000, 0.07, 65 - age));
    assert.ok(html.includes(expected), `age ${age} article missing ${expected}`);
  }
});

test('all specialized calculators load the authoritative shared utility', () => {
  for (const file of [
    'index.html',
    'coast-fire-calculator-for-couples.html',
    'coast-fire-calculator-with-social-security.html',
    'coast-fire-calculator-with-pension.html',
    'coast-fire-calculator-with-pension-and-social-security.html',
    'coast-fire-calculator-by-age.html',
    'lean-fire-calculator.html'
  ]) assert.ok(read(file).includes('/coast-fire-math.js'), `${file} does not load shared math`);
});

test('prohibited stale Social Security guidance is absent', () => {
  const site = fs.readdirSync(root).filter(f => f.endsWith('.html')).map(read).join('\n');
  assert.doesNotMatch(site, /80% Haircut|SS fund depletion risk date|\$14K<\/div><div class="sl">Avg annual SS benefit/i);
  assert.doesNotMatch(site, /WEP can reduce|must account for the <strong>Windfall Elimination Provision/i);
});
