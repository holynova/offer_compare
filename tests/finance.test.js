import test from 'node:test'
import assert from 'node:assert/strict'
import { calculate, incomeTax, bonusTax, blankOffer, compare, presets } from '../finance.js'

const salary = { ...blankOffer, company: '测试', monthly: 20000, socialRate: 0, fundRate: 0 }
const run = (overrides, year = 1, scenario = 'base') => calculate({ ...salary, ...overrides }, year, scenario)

test('综合所得按全年应纳税所得额分档，年终奖单独计税在 36000 元上方跳档', () => {
  for (const [base, expected] of [
    [0, 0],
    [36000, 1080],
    [144000, 11880],
    [300000, 43080],
    [420000, 73080],
    [660000, 145080],
    [960000, 250080],
    [1000000, 268080],
  ]) {
    assert.equal(incomeTax(base), expected)
  }
  assert.equal(bonusTax(36000), 1080)
  assert.equal(bonusTax(36001), 3390.1)
})
test('股票不变成到手工资，个人公积金抵税并从实发中扣除', () => {
  assert.equal(run({}).net, 220920)
  const stock = run({ grant: 400000 })
  assert.equal(stock.rsu, 100000)
  assert.equal(stock.net, 220920)
  assert.equal(stock.gross, 340000)
  const fund = run({ fundRate: 10 })
  assert.equal(fund.tax, 14280)
  assert.equal(fund.net, 201720)
})
test('缴费基数、专项附加扣除、房租和交通各计一次', () => {
  const result = run({
    socialBase: 10000,
    socialRate: 10,
    fundBase: 15000,
    fundRate: 10,
    extraFund: 200,
    deduction: 1000,
    rent: 3000,
    expense: 1000,
  })
  assert.equal(result.tax, 11040)
  assert.equal(result.net, 196560)
  assert.equal(result.free, 148560)
})
test('固定薪数、签字费、月补贴和浮动奖金分开，只有工资和奖金随涨薪变化', () => {
  const offer = { months: 13, bonus: 2, sign: 10000, subsidy: 500, raise: 10 }
  assert.equal(run(offer).cash, 316000)
  assert.equal(run(offer, 2).cash, 336000)
  assert.equal(run(offer, 1, 'floor').cash, 276000)
  assert.equal(run(offer, 1, 'high').cash, 336000)
})
test('仅在政策有效期且具备资格时用年终奖两种算法取低，低收入合并更省', () => {
  const offer = { bonus: 2, taxMode: 'auto', firstYear: 2027 }
  assert.equal(run(offer).tax, 22870)
  assert.equal(run(offer, 2).tax, 27080)
  assert.equal(run({ ...offer, monthly: 3000 }).tax, 0)
  assert.equal(run({ ...offer, taxMode: 'merge' }).tax, 27080)
})
test('股票和期权按实际归属，期权扣行权成本、概率和汇率，归属结束后为零', () => {
  const o = {
    grant: 100000,
    fx: 7,
    options: 1000,
    price: 100,
    strike: 40,
    chance: 50,
    vest: [0, 40, 30, 30, 0],
  }
  assert.equal(run(o).gross, 240000)
  assert.equal(run(o, 2).rsu, 280000)
  assert.equal(run(o, 2).option, 84000)
  assert.equal(run(o, 2).gross, 604000)
  assert.equal(run(o, 5).gross, 240000)
  assert.equal(run({ ...o, strike: 101 }, 2).option, 0)
  assert.equal(run(o, 2, 'floor').gross, 240000)
  assert.equal(run(o, 2, 'high').option, 252000)
  assert.equal(run({ ...o, stockChange: -100 }, 2).gross, 240000)
})
test('通勤计往返，大小周和年假改变时薪，低结余可为负', () => {
  const o = { hours: 8, commute: 30, leave: 8, rent: 20000 }
  assert.equal(run(o).time, 2160)
  assert.equal(run(o).free, -19080)
  assert.equal(run(o).hourly, 220920 / 2160)
  assert.equal(run({ ...o, days: 5.5 }).time, 2394)
})
test('切换偏好能改变推荐，等分并列，单份不推荐，负结余按实际高低排', () => {
  const a = { ...salary, monthly: 22000, hours: 12, rent: 30000 }
  const b = { ...salary, hours: 6, rent: 30000 }
  const check = (offers, weights) => compare(offers, 1, 'base', weights).map((r) => r.best)
  assert.deepEqual(check([a, b], [0, 100, 0, 0, 0, 0]), [true, false])
  assert.deepEqual(check([a, b], [0, 0, 100, 0, 0, 0]), [false, true])
  assert.deepEqual(check([a, a], presets.均衡), [true, true])
  assert.deepEqual(check([b], presets.均衡), [false])
})

test('按股数授予的 RSU 支持港币和非等额归属，股价变化不会污染现金', () => {
  const grant = {
    shares: 1000,
    price: 300,
    currency: 'HKD',
    fx: 0.92,
    vest: [10, 20, 30, 40, 0],
    stockChange: -25,
  }
  assert.equal(run(grant, 2).rsu, 41400)
  assert.equal(run(grant, 2).net, 220920)
  assert.equal(run(grant, 5).rsu, 0)
  assert.equal(run(grant, 2, 'floor').rsu, 0)
})

test('单位和个人公积金合并入账，单位缴费不重复进入总包或到手', () => {
  const result = run({ fundRate: 10, employerFund: 2000 })
  assert.equal(result.fundTotal, 48000)
  assert.equal(result.net, 201720)
  assert.equal(result.gross, 240000)
})
