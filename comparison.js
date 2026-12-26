import { calculate, dimensions, scenarios } from './finance.js'
import { control, esc, icon, logo, number, offerLabel, palette, segment, wan, yuan } from './ui.js'
import { radar } from './charts.js'

const categories = { income: '薪酬', equity: '股权', life: '工作生活', score: '综合评分' }
const workweek = { 5: '双休', 5.5: '大小周', 6: '单休' }

const metrics = {
  income: [
    ['税前月薪', (r) => r.monthly, 1],
    ['固定薪数', (r) => r.offer.months + ' 薪'],
    ['固定年收入', (r) => r.fixed, 1],
    ['浮动年终奖', (r) => r.bonus, 1],
    ['签字费', (r) => r.sign, 1],
    ['税前现金', (r) => r.cash, 1],
    ['股票和期权估值', (r) => r.equity, 1],
    ['税前总包', (r) => r.gross, 1],
    ['个人社保', (r) => r.social],
    ['个人公积金', (r) => r.fund],
    ['单位公积金', (r) => r.offer.employerFund * 12, 1],
    ['公积金年入账', (r) => r.fundTotal, 1],
    ['年终奖计税', (r) => (!r.bonus ? '无奖金' : r.split ? '单独计税' : '并入综合所得')],
    ['现金个税', (r) => r.tax],
    ['税后现金', (r) => r.net, 1],
    ['月均到手', (r) => r.net / 12, 1],
    ['年现金结余', (r) => r.free, 1],
  ],
  equity: [
    ['授予股票总值', (r) => r.grantValue],
    ['股价变动假设', (r) => r.offer.stockChange + '%'],
    ['折算汇率', (r) => r.offer.fx + ' 元/' + r.offer.currency],
    ['当年归属比例', (r) => r.offer.vest[r.year - 1] + '%'],
    ['归属股票估值', (r) => r.rsu, 1],
    ['授予期权总量', (r) => number(r.offer.options) + ' 份'],
    ['参考单价', (r) => r.offer.price + ' ' + r.offer.currency],
    ['行权价', (r) => r.offer.strike + ' ' + r.offer.currency],
    ['当年行权成本', (r) => r.offer.strike * r.offer.options * r.vested * r.offer.fx],
    ['行权净价差合计', (r) => r.potential],
    ['预期兑现概率', (r) => r.offer.chance + '%'],
    ['期权期望值', (r) => r.option, 1],
    ['当年权益估值', (r) => r.equity, 1],
    ['权益占总包', (r) => (r.gross ? (r.equity / r.gross) * 100 : 0).toFixed(1) + '%'],
    ['权益归零后总包', (r) => r.cash, 1],
    ['股价跌 30% 后总包', (r) => shock(r, 0.7), 1],
    ['股价涨 30% 后总包', (r) => shock(r, 1.3), 1],
  ],
  life: [
    ['城市', (r) => r.offer.city || '未填'],
    ['工作制', (r) => workweek[r.offer.days]],
    ['每日工作', (r) => r.offer.hours, -1, (n) => n + ' 小时'],
    ['单程通勤', (r) => r.offer.commute, -1, (n) => n + ' 分钟'],
    ['带薪年假', (r) => r.offer.leave, 1, (n) => n + ' 天'],
    ['年占用时间', (r) => r.time, -1, (n) => number(n) + ' 小时'],
    ['含通勤时薪', (r) => r.hourly, 1],
    ['月租金', (r) => r.offer.rent, -1],
    ['其他月支出', (r) => r.offer.expense, -1],
    ['月均现金结余', (r) => r.free / 12, 1],
    ['年现金结余', (r) => r.free, 1],
    ['备注', (r) => r.offer.note || '无'],
  ],
  score: [
    ...dimensions.map((name, i) => [name, (r) => r.points[i], 1, (n) => n.toFixed(1)]),
    ['综合评分', (r) => r.score, 1, (n) => n.toFixed(1)],
  ],
}

function shock(row, ratio) {
  const stockChange = (100 + row.offer.stockChange) * ratio - 100
  return calculate({ ...row.offer, stockChange }, row.year, row.scenario).gross
}

function card(row, i, count) {
  const { offer, score, gross, fixed, bonus, sign, equity, net, hourly, year } = row
  const parts = [
    ['固定薪资', fixed],
    ['奖金', bonus + sign],
    ['股票期权', equity],
  ]
  const tone = palette[i]
  const name = esc(offer.company)
  return `<article class="card panel ${row.best ? 'winner' : ''}" style="--tone:${tone}" data-index="${i}">
    <div class="card-top">
      ${logo(offer, i)}
      <div class="identity">
        <div><h2 title="${name}">${name}</h2>${row.best ? `<span class="medal">${icon('trophy', 13)}${count > 1 ? '并列推荐' : '综合推荐'}</span>` : ''}</div>
        <p>${esc([offer.city, offer.role].filter(Boolean).join(' · ') || '未填写城市和岗位')}</p>
      </div>
      ${control('edit', 'pencil', '编辑' + offer.company)}
      ${control('more', 'ellipsis', '更多操作 · ' + offer.company, 'aria-expanded="false"')}
      <div class="menu" hidden>
        <button data-act="duplicate">${icon('copy')}复制一份</button>
        <button class="danger" data-act="delete">${icon('trash-2')}删除</button>
      </div>
    </div>
    <div class="primary">
      <div><button class="caption" data-act="breakdown">${year === 1 ? '首年' : '第 ' + year + ' 年'}税前总包 ${icon('info', 14)}</button>
        <button class="total" data-act="breakdown" aria-label="${name}总包明细"><span>¥</span>${wan(gross)}<small>万</small></button>
      </div>
      <button class="ring" data-act="preferences" aria-label="${name}综合评分 ${score}，调整权重">
        <svg viewBox="0 0 72 72"><circle cx="36" cy="36" r="32" stroke="#edf0f6"/><circle cx="36" cy="36" r="32" pathLength="100" stroke="var(--tone)" stroke-dasharray="${score} 100" stroke-linecap="round" transform="rotate(-90 36 36)"/></svg>
        <strong>${score.toFixed(1)}</strong><span>综合分</span>
      </button>
    </div>
    <button class="composition" data-act="breakdown" aria-label="${name}薪酬构成">
      <span class="bar">${parts.map(([part, n]) => (n ? `<i title="${part} ${yuan(n)}" style="flex:${n};background:var(--${part})"></i>` : '')).join('')}</span>
      <span class="split">${parts.map(([part, n]) => `<span><span class="key" style="--dot:var(--${part})">${part}</span><strong>${n ? +wan(n) + ' 万' : '0 万'}</strong></span>`).join('')}</span>
    </button>
    <div class="bottom"><span>${icon('wallet', 16)}税后现金 <b>${wan(net)} 万</b></span><span>${icon('clock-3', 16)}实际时薪 <b>${yuan(hourly)}</b></span></div>
  </article>`
}

export function comparison(rows, tab, weights) {
  const best = rows.filter((r) => r.best)
  const tableRows = metrics[tab]
    .map(([label, get, order, show], k) => {
      const values = rows.map(get)
      const texts = values.map((v) => (show ? show(v) : typeof v === 'number' ? yuan(v) : v))
      const highlight = order && new Set(texts).size > 1
      const goal = highlight && (order === 1 ? Math.max(...values) : Math.min(...values))
      const weight =
        tab === 'score' && k < 6
          ? `<small>${Math.round((weights[k] / weights.reduce((a, b) => a + b)) * 100)}%</small>`
          : ''
      return `<tr><th>${label}${weight}</th>${texts
        .map((text, i) => {
          const high = highlight && text === texts[values.indexOf(goal)]
          return `<td class="${high ? 'high' : ''}">${esc(text)}</td>`
        })
        .join('')}</tr>`
    })
    .join('')
  return `<div class="cards">${rows.map((r, i) => card(r, i, best.length)).join('')}</div>
    <div class="lower">
      <section class="panel details">
        <div class="heading"><h2>逐项对比</h2>${segment('tab', categories, tab, '明细分类')}</div>
        <div class="scroll"><table style="--count:${rows.length}">
        <thead><tr><th>对比项</th>${rows.map((r, i) => `<th><span class="company" style="--tone:${palette[i]}">${esc(offerLabel(rows, i))}</span></th>`).join('')}</tr></thead>
        <tbody>${tableRows}</tbody></table></div>
        <p class="footnote muted">${
          {
            income:
              '固定收入含月补贴。月均到手含奖金和当年签字费，不含股权。公积金入账含个人和单位两部分，单位缴费不计入总包或到手。',
            equity:
              '涨跌幅基于所选情景调整，不改变现金。行权成本按当年归属份数全部行权计算，已在价差中扣除。权益为税前估值，不代表可变现。',
            life: '时薪按税后现金除以工作和往返通勤总时数计算。现金结余已扣除所填的房租和日常支出。',
            score:
              '前 3 项按当前各份 Offer 相对得分，后 3 项来自个人评价。各项按权重计算，评分随参选方案变化。',
          }[tab]
        }</p>
      </section>
      <aside>${radar(rows)}${insight(rows)}</aside>
    </div>`
}

function insight(rows) {
  if (rows.length === 1)
    return '<section class="panel insight">再添加一份 Offer，查看综合推荐和差额。</section>'
  const [first, second] = rows
    .map((r, i) => ({ ...r, name: esc(offerLabel(rows, i)) }))
    .sort((a, b) => b.score - a.score)
  const delta = (a, b) =>
    Math.round(a) === Math.round(b)
      ? '相同'
      : (a > b ? '多' : '少') + yuan(Math.abs(Math.round(a) - Math.round(b)))
  const direction =
    first.score === second.score ? '与下一名并列' : '领先 ' + (first.score - second.score).toFixed(1) + ' 分'
  const hrs = Math.round(Math.abs(first.time - second.time))
  return `<section class="panel insight"><h2>${icon('lightbulb', 18)}选择参考</h2>
    <p>按当前权重，<b>${first.name}</b> ${direction}。和 ${second.name} 相比，年现金结余${delta(first.free, second.free)}，每年工作和通勤${hrs ? (first.time > second.time ? '多' : '少') + number(hrs) + ' 小时' : '用时相同'}。</p>
    ${first.equity ? `<p>如果权益无法变现，${first.name} 的税前总包将减少 ${yuan(first.equity)}。签约前确认归属日期和离职条款。</p>` : ''}
  </section>`
}

export function csv(rows, forecast, scenario) {
  const header = ['对比项', ...rows.map((r, i) => offerLabel(rows, i))]
  const data = [
    header,
    ['情景', ...rows.map(() => scenarios[scenario])],
    ['起算年份', ...rows.map((r) => r.offer.firstYear)],
    ['对比年份', ...rows.map((r) => (forecast ? '五年' : '第' + r.year + '年'))],
    ['岗位', ...rows.map((r) => r.offer.role)],
  ]
  if (!forecast) {
    for (const [label, get, , show] of Object.values(metrics).flat()) {
      data.push([
        label,
        ...rows.map((r) => {
          const n = get(r)
          return show ? show(n) : typeof n === 'number' ? +n.toFixed(2) : n
        }),
      ])
    }
  } else {
    for (const [metric, label] of Object.entries({
      gross: '税前总包',
      net: '税后现金',
      free: '现金结余',
      equity: '归属权益',
    })) {
      const years = [1, 2, 3, 4, 5].map((year) => rows.map((r) => calculate(r.offer, year, scenario)[metric]))
      years.forEach((values, i) => data.push([label + ' 第' + (i + 1) + '年', ...values]))
      data.push([
        label + ' 五年合计',
        ...rows.map((_, i) => +years.reduce((sum, values) => sum + values[i], 0).toFixed(2)),
      ])
    }
  }
  const cell = (value) => {
    let text = String(value)
    if (typeof value === 'string' && /^\s*[=+@-]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  return '\uFEFF' + data.map((row) => row.map(cell).join(',')).join('\r\n')
}
