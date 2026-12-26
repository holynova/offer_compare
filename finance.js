export const blankOffer = {
  company: '',
  city: '',
  role: '',
  monthly: 0,
  months: 12,
  bonus: 0,
  sign: 0,
  raise: 0,
  subsidy: 0,
  firstYear: new Date().getFullYear(),
  taxMode: 'merge',
  socialBase: 0,
  socialRate: 10.5,
  fundBase: 0,
  fundRate: 7,
  extraFund: 0,
  employerFund: 0,
  deduction: 0,
  grant: 0,
  shares: 0,
  currency: 'CNY',
  fx: 1,
  options: 0,
  price: 0,
  strike: 0,
  chance: 0,
  vest: [25, 25, 25, 25, 0],
  stockChange: 0,
  rent: 0,
  expense: 0,
  commute: 30,
  days: 5,
  hours: 8,
  leave: 5,
  growth: 7,
  team: 7,
  stability: 7,
  note: '',
}

export const scenarios = { floor: '保底', base: '预期', high: '乐观' }
export const dimensions = ['税前总包', '现金结余', '工作生活', '职业成长', '团队氛围', '稳定性']
export const presets = {
  均衡: [25, 30, 15, 12, 8, 10],
  现金优先: [5, 85, 3, 2, 2, 3],
  生活优先: [5, 20, 50, 5, 15, 5],
  成长优先: [10, 15, 10, 40, 15, 10],
}

const brackets = [
  [36000, 3, 0],
  [144000, 10, 2520],
  [300000, 20, 16920],
  [420000, 25, 31920],
  [660000, 30, 52920],
  [960000, 35, 85920],
  [Infinity, 45, 181920],
]

const cents = (n) => Math.round(n * 100) / 100

export function incomeTax(taxable) {
  const [, rate, quick] = brackets.find(([limit]) => taxable <= limit)
  return cents(Math.max(0, (taxable * rate) / 100 - quick))
}

export function bonusTax(bonus) {
  const [, rate, quick] = brackets.find(([limit]) => bonus <= limit)
  return cents((bonus * rate) / 100 - quick / 12)
}

export function calculate(o, year = 1, scenario = 'base') {
  const monthly = cents(o.monthly * (1 + o.raise / 100) ** (year - 1))
  const fixed = cents(monthly * o.months + o.subsidy * 12)
  const sign = year === 1 ? o.sign : 0
  const bonus = cents(monthly * o.bonus * { floor: 0, base: 1, high: 1.5 }[scenario])
  const cash = cents(fixed + bonus + sign)
  const social = cents(((o.socialBase || monthly) * o.socialRate) / 100) * 12
  const fund = cents(((o.fundBase || monthly) * o.fundRate) / 100 + o.extraFund) * 12
  const fundTotal = cents(fund + o.employerFund * 12)
  const taxable = cents(cash - 60000 - social - fund - o.deduction * 12)
  const merged = incomeTax(taxable)
  const calendar = o.firstYear + year - 1
  const eligible = o.taxMode === 'auto' && calendar <= 2027 && bonus > 0
  const separate = eligible ? cents(incomeTax(cents(taxable - bonus)) + bonusTax(bonus)) : null
  const split = eligible && separate < merged
  const tax = split ? separate : merged
  const net = cents(cash - social - fund - tax)
  const free = cents(net - (o.rent + o.expense) * 12)

  const vested = o.vest[year - 1] / 100
  const multiplier = (1 + o.stockChange / 100) * { floor: 0, base: 1, high: 1.3 }[scenario]
  const grantValue = (o.shares ? o.shares * o.price : o.grant) * o.fx
  const rsu = cents(grantValue * multiplier * vested)
  const potential = cents(Math.max(0, o.price * multiplier - o.strike) * o.options * vested * o.fx)
  const option = cents(potential * (scenario === 'high' ? 1 : o.chance / 100))
  const equity = cents(rsu + option)
  const gross = cents(cash + equity)
  const days = 248 + (o.days - 5) * 52 - o.leave
  const time = days * (o.hours + o.commute / 30)
  return {
    monthly,
    fixed,
    sign,
    bonus,
    cash,
    social,
    fund,
    fundTotal,
    tax,
    calendar,
    split,
    separate,
    merged,
    net,
    free,
    grantValue,
    vested,
    rsu,
    potential,
    option,
    equity,
    gross,
    time,
    days,
    hourly: net / time,
  }
}

export function compare(offers, year, scenario, weights) {
  const rows = offers.map((offer) => ({ offer, year, scenario, ...calculate(offer, year, scenario) }))
  const maxGross = Math.max(...rows.map((r) => r.gross))
  const minFree = Math.min(0, ...rows.map((r) => r.free))
  const maxFree = Math.max(...rows.map((r) => r.free))
  const minTime = Math.min(...rows.map((r) => r.time))
  const sum = weights.reduce((a, b) => a + b, 0)
  for (const row of rows) {
    const { growth, team, stability } = row.offer
    row.points = [
      maxGross ? (row.gross / maxGross) * 100 : 100,
      maxFree === minFree ? 100 : ((row.free - minFree) / (maxFree - minFree)) * 100,
      (minTime / row.time) * 100,
      growth * 10,
      team * 10,
      stability * 10,
    ]
    row.score = Math.round((row.points.reduce((n, p, i) => n + p * weights[i], 0) / sum) * 10) / 10
  }
  const top = Math.max(...rows.map((r) => r.score))
  return rows.map((row) => ({ ...row, best: rows.length > 1 && row.score === top }))
}
