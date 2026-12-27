import { calculate, dimensions } from './finance.js'
import { esc, icon, number, offerLabel, palette, segment, yuan } from './ui.js'

function legend(rows) {
  return `<div class="legend">${rows.map((r, i) => `<span style="--tone:${palette[i]}">${esc(offerLabel(rows, i))}</span>`).join('')}</div>`
}

export function radar(rows) {
  const pos = (i, ratio) => [
    175 + 100 * ratio * Math.sin((i * Math.PI) / 3),
    135 - 100 * ratio * Math.cos((i * Math.PI) / 3),
  ]
  const polygon = (points) => dimensions.map((_, i) => pos(i, points[i] / 100).join(',')).join(' ')
  return `<section class="panel radar">
    <div class="heading"><h2>多维评分</h2>
      <button class="link" data-act="preferences">${icon('sliders-horizontal', 15)}评分偏好</button>
    </div>
    <svg viewBox="0 0 350 270" class="plot" role="img" aria-label="各 Offer 六维得分，明细见逐项对比的综合评分">
      ${[100, 80, 60, 40, 20].map((v, i) => `<polygon fill="${i % 2 ? '#fff' : '#f7f9fd'}" stroke="#dce2ec" points="${polygon(dimensions.map(() => v))}"/>`).join('')}
      ${dimensions
        .map((d, i) => {
          const [x, y] = pos(i, 1)
          const [tx, ty] = pos(i, i % 3 ? 1.12 : 1.22)
          return `<path stroke="#dce2ec" d="M175 135 L${x} ${y}"/><text x="${tx}" y="${ty + 4}" text-anchor="${!(i % 3) ? 'middle' : i < 3 ? 'start' : 'end'}">${d}</text>`
        })
        .join('')}
      ${rows
        .map(
          (r, i) => `<g fill="${palette[i]}" stroke="${palette[i]}">
        <polygon fill-opacity=".08" stroke-width="2" stroke-linejoin="round" points="${polygon(r.points)}"/>
        ${r.points
          .map((p, j) => {
            const [x, y] = pos(j, p / 100)
            return `<circle cx="${x}" cy="${y}" r="3" stroke="white" stroke-width="1"><title>${esc(offerLabel(rows, i))} · ${dimensions[j]} ${p.toFixed(1)}</title></circle>`
          })
          .join('')}</g>`,
        )
        .join('')}
    </svg>
    ${legend(rows)}
  </section>`
}

const series = { gross: '税前总包', net: '税后现金', free: '现金结余', equity: '归属权益' }

export function forecast(rows, scenario, metric) {
  const available = { ...series }
  if (!rows.some(({ offer: o }) => o.grant || o.shares || o.options)) delete available.equity
  if (!rows.some(({ offer: o }) => o.rent || o.expense)) delete available.free
  const years = [1, 2, 3, 4, 5]
  const values = rows.map((r) => years.map((y) => calculate(r.offer, y, scenario)[metric]))
  const totals = values.map((group) => group.reduce((sum, amount) => sum + amount, 0))
  const top = Math.max(...totals)
  const max = Math.max(0, ...values.flat())
  const min = Math.min(0, ...values.flat())
  const size = (max - min || 100000) / 4
  const step = 10 ** Math.floor(Math.log10(size))
  const unit = Math.ceil(size / step) * step
  const bottom = Math.floor(min / unit)
  const count = Math.ceil(max / unit) - bottom || 4
  const grid = Array.from({ length: count + 1 }, (_, i) => (bottom + i) * unit)
  const narrow = matchMedia('(max-width: 760px)').matches
  const width = narrow ? 510 : 1040
  const span = width - (narrow ? 132 : 168)
  const x = (i) => 92 + (i * span) / 4
  const y = (n) => 294 - ((n / unit - bottom) / count) * 264
  return `<section class="panel forecast">
    <div class="heading"><h2>五年${series[metric]} <small>单位 · 万元</small></h2>${segment('metric', available, metric, '收益指标')}</div>
    <div class="scroll"><svg viewBox="0 0 ${width} 350" class="plot" role="img" aria-label="五年${series[metric]}趋势，逐年金额见下表">
      ${grid.map((n) => `<path stroke="#d8dfec" stroke-dasharray="4 4" d="M92 ${y(n)}h${span}"/><text x="72" y="${y(n) + 5}" text-anchor="end">${+(n / 10000).toPrecision(4)}</text>`).join('')}
      ${years.map((v, i) => `<text x="${x(i)}" y="330" text-anchor="middle">第 ${v} 年</text>`).join('')}
      ${values
        .map(
          (v, i) => `<g stroke="${palette[i]}" stroke-width="3" fill="white">
        <polyline points="${v.map((n, k) => [x(k), y(n)].join(',')).join(' ')}" fill="none"/>
        ${v.map((n, k) => `<circle cx="${x(k)}" cy="${y(n)}" r="5"><title>${esc(offerLabel(rows, i))} · 第 ${k + 1} 年 ${yuan(n)}</title></circle>`).join('')}
      </g>`,
        )
        .join('')}
    </svg></div>
    ${legend(rows)}
  </section>
  <section class="panel">
    <div class="heading"><h2>逐年金额 <small>单位 · 元</small></h2></div>
    <div class="scroll"><table style="--count:6"><thead><tr><th>Offer</th>${years.map((y) => `<th>第 ${y} 年</th>`).join('')}<th>五年合计</th></tr></thead>
    <tbody>${values.map((group, i) => `<tr><th>${esc(offerLabel(rows, i))}</th>${group.map((n) => `<td>${number(n)}</td>`).join('')}<td class="${totals[i] === top ? 'high' : ''}">${yuan(totals[i])}</td></tr>`).join('')}</tbody></table></div>
    <p class="muted footnote">按完整工作年计算。签字费只计首年，股权按归属计划计入，未假设续授。金额不折现。税后现金与结余均不含股票或期权。</p>
  </section>`
}
