import { blankOffer, calculate, dimensions, presets, scenarios } from './finance.js'
import { control, esc, icon, segment, yuan } from './ui.js'

export const closeButton = () => control('close', 'x', '关闭')
const choices = {
  taxMode: { merge: '并入综合所得', auto: '符合单独计税条件，取较低税额' },
  days: { 5: '双休', 5.5: '大小周', 6: '单休' },
  currency: { CNY: '人民币 CNY', USD: '美元 USD', HKD: '港币 HKD', other: '其他外币' },
}
const fields = {
  company: ['公司或方案名称', 'text', 28],
  city: ['城市', 'text', 18],
  role: ['岗位与职级', 'text', 36],
  monthly: ['税前月薪', '元', 10000000, 1],
  months: ['固定薪数', '薪', 36, 1],
  bonus: ['浮动年终奖', '个月', 60],
  sign: ['首年签字费', '元'],
  subsidy: ['每月应税补贴', '元'],
  raise: ['预计年涨薪', '%', 100, -100],
  firstYear: ['起算年份', '年', 2100, 2025, 1],
  taxMode: ['年终奖计税方式'],
  socialBase: ['社保月基数', '元'],
  socialRate: ['个人社保合计比例', '%', 100],
  fundBase: ['公积金月基数', '元'],
  fundRate: ['个人公积金比例', '%', 100],
  extraFund: ['每月个人补充公积金', '元'],
  employerFund: ['单位公积金月缴额', '元'],
  deduction: ['每月专项附加扣除', '元'],
  grant: ['股票授予总值（RSU）', '原币'],
  shares: ['股票授予股数（RSU）', '股', 1e9, 0, 1],
  options: ['期权总数', '份', 1e9, 0, 1],
  price: ['参考股价', '原币/股'],
  strike: ['行权价', '原币/股'],
  chance: ['期权兑现概率', '%', 100],
  currency: ['股权币种'],
  fx: ['每单位原币折合人民币', '元', 10000, 0.000001, 0.000001],
  stockChange: ['假设股价变化', '%', 1000, -100],
  hours: ['每日工作（不含休息）', '小时', 24, 0.5],
  days: ['每周工作制'],
  commute: ['单程通勤', '分钟', 600],
  leave: ['可休带薪年假', '天', 180],
  rent: ['月房租', '元'],
  expense: ['其他月支出（含交通）', '元'],
  note: ['备注', 'text', 280],
}
const groups = [
  [
    '基本薪酬',
    ['company', 'role', 'city', 'firstYear', 'monthly', 'months', 'bonus', 'sign', 'subsidy', 'raise'],
  ],
  [
    '五险一金与个税',
    ['socialBase', 'socialRate', 'fundBase', 'fundRate', 'extraFund', 'employerFund', 'deduction', 'taxMode'],
  ],
  [
    '股票与期权',
    ['currency', 'fx', 'grant', 'shares', 'price', 'stockChange', 'options', 'strike', 'chance'],
  ],
  ['工作与生活', ['hours', 'days', 'commute', 'leave', 'rent', 'expense']],
]
const ratings = ['growth', 'team', 'stability']

function input(key, value) {
  const [label, unit, max = 1e9, min = 0, step = 0.01] = fields[key]
  const attr = `name="${key}" id="f-${key}"`
  const title = `<label for="f-${key}">${label}${['monthly', 'company'].includes(key) ? '<em> *</em>' : ''}</label>`
  let field
  if (choices[key]) {
    field = `<select ${attr}>${Object.entries(choices[key])
      .map(([k, v]) => `<option value="${k}" ${k === String(value) ? 'selected' : ''}>${v}</option>`)
      .join('')}</select>`
  } else if (unit === 'text') {
    const placeholder = {
      company: '如 云杉科技',
      role: '如 产品经理 P7',
      city: '如 上海',
      note: '如 试用期、调薪约定、股权回购条款',
    }
    field = `<input ${attr} type="text" maxlength="${max}" placeholder="${placeholder[key]}" value="${esc(value)}" ${key === 'company' ? 'required pattern=".*\\S.*"' : ''}>`
  } else {
    const base = key === 'socialBase' || key === 'fundBase'
    field = `<div class="numeric"><input ${attr} type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${value || (key === 'chance' ? '0' : '')}" placeholder="${base ? '跟随月薪' : '0'}" ${min > 0 ? 'required' : ''}><span>${unit}</span></div>`
  }
  return `<div class="field ${['taxMode', 'note'].includes(key) ? 'full' : ''}">${title}${field}</div>`
}

function range(label, name, value, max, min = 0) {
  return `<label class="range"><span>${label}</span><input type="range" min="${min}" max="${max}" name="${name}" value="${value}"><output>${value}</output></label>`
}

const hints = [
  '固定薪数只填合同保证发放的部分。比如 12 + 3，分别填 12 薪和 3 个月。按完整自然年估算，五险一金使用示例比例，请按实际缴费调整。',
  '基数留空或填 0 时按当年月薪。请核实缴费比例、基数上下限和可抵扣额。单位公积金请填每月实际金额（含补充），只作福利展示。',
  '股票总值和股数二选一。按股数填时请填写参考股价。期权按每份一股计算。两者共用币种和归属计划，估值不计入税后现金。',
  '时薪包含往返通勤。房租和其他支出只影响结余，专项附加扣除请单独填写。',
]

function vesting(values) {
  return `<div class="full vest"><div>每年归属比例 <output id="vest-sum"></output></div>
    <div class="schedules">${[
      ['四年均分', [25, 25, 25, 25, 0]],
      ['逐年递增', [10, 20, 30, 40, 0]],
      ['三年归属', [33, 33, 34, 0, 0]],
      ['首年全部', [100, 0, 0, 0, 0]],
    ]
      .map(
        ([title, parts]) => `<button type="button" data-act="schedule" data-key="${parts}">${title}</button>`,
      )
      .join('')}</div>
    <div class="years">${values.map((v, i) => `<label>第 ${i + 1} 年<span class="numeric"><input type="number" inputmode="decimal" name="v${i}" min="0" max="100" step="0.01" value="${v}"><span>%</span></span></label>`).join('')}</div>
  </div>`
}

export function editor(o, title) {
  return `<div class="dialog-head"><h2 id="title">${title}</h2>${closeButton()}</div>
    <form id="editor" autocomplete="off" novalidate>
      <div class="body">
        ${groups
          .map(
            (
              [name, keys],
              i,
            ) => `<details ${i === 0 ? 'open' : ''}><summary>${icon(['wallet', 'landmark', 'chart-pie', 'briefcase-business'][i], 18)}${name}${icon('chevron-down')}</summary>
          <p class="hint">${hints[i]}</p>
          <div class="fields">${keys.map((key) => input(key, o[key])).join('')}${i === 2 ? vesting(o.vest) : ''}</div>
          ${i === 3 ? `<h3>主观评价 · 满分 10 分</h3>${ratings.map((key, k) => range(dimensions[k + 3], key, o[key], 10, 1)).join('')}${input('note', o.note)}` : ''}
        </details>`,
          )
          .join('')}
      </div>
      <div class="dialog-actions"><p id="estimate" aria-live="polite"></p><button type="button" class="btn" data-act="close">取消</button><button class="btn brand-btn" type="submit">保存 Offer</button></div>
    </form>`
}

export function readOffer(form, report = false) {
  const el = form.elements
  const values = {}
  for (const key of [...Object.keys(fields), ...ratings]) {
    values[key] = typeof blankOffer[key] === 'string' ? el[key].value.trim() : Number(el[key].value)
  }
  const foreign = values.currency !== 'CNY'
  el.fx.readOnly = !foreign
  if (!foreign) {
    el.fx.value = '1'
    values.fx = 1
  }
  values.vest = Array.from({ length: 5 }, (_, i) => Number(el['v' + i].value))
  const total = Number(values.vest.reduce((a, b) => a + b, 0).toFixed(2))
  const invalid = total > 100 || (total < 100 && (values.grant || values.shares || values.options))
  const summary = form.querySelector('#vest-sum')
  summary.textContent = '合计 ' + total + '%'
  summary.classList.toggle('error', Boolean(invalid))
  el.v0.setCustomValidity(invalid ? '有股权时五年归属比例合计须为 100%' : '')
  el.shares.setCustomValidity(values.shares && values.grant ? '股票总值和股票股数只填一项，避免重复计算' : '')
  el.chance.setCustomValidity(values.options && !el.chance.value ? '请填写兑现概率，无法兑现请填 0' : '')
  el.price.setCustomValidity((values.options || values.shares) && !values.price ? '请填写参考股价' : '')
  const issue = form.querySelector('input:invalid, select:invalid')
  if (issue) {
    if (report) {
      issue.closest('details').open = true
      issue.focus()
      issue.reportValidity()
    }
    return null
  }
  return values
}

export function preview(form, year, scenario) {
  for (const slider of form.querySelectorAll('input[type="range"]'))
    slider.nextElementSibling.value = slider.value
  const o = readOffer(form)
  const output = form.querySelector('#estimate')
  if (!o) {
    const issue = form.querySelector('input:invalid, select:invalid')
    output.textContent = issue.validity.customError ? issue.validationMessage : '请填公司和月薪，检查各项取值'
    return
  }
  const r = calculate(o, year, scenario)
  output.innerHTML = `${scenarios[scenario]} · 第 ${year} 年总包 <b>${yuan(r.gross)}</b><br>税后现金 <b>${yuan(r.net)}</b>`
}

export function preferences(weights) {
  const selected = Object.keys(presets).find((k) => String(presets[k]) === String(weights))
  return `<div class="dialog-head"><h2 id="title">评分偏好</h2>${closeButton()}</div>
    <form id="prefs">
      <div class="body">
        ${segment('preset', Object.fromEntries(Object.keys(presets).map((k) => [k, k])), selected, '偏好预设')}
        <p class="hint">数字越大越看重，系统会按总和折算权重。右侧显示相对权重值。</p>
        ${dimensions.map((label, k) => range(label, 'w' + k, weights[k], 100)).join('')}
        <p class="hint">总包、扣除生活支出后的现金结余和时间按参选方案比较。成长、团队与稳定性来自每份 Offer 的个人评价。</p>
        <div id="ranking" aria-live="polite"></div>
      </div>
      <div class="dialog-actions"><button type="button" class="btn" data-act="close">取消</button><button class="btn brand-btn" type="submit">应用偏好</button></div>
    </form>`
}
