import { blankOffer, calculate, dimensions, presets, scenarios } from './finance.js'
import { control, esc, icon, segment, yuan } from './ui.js'

import { parseSalary } from './salary.js'

export const closeButton = () => control('close', 'x', '关闭')
const choices = {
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

const ratings = ['growth', 'team', 'stability']
const plans = {
  四年均分: [25, 25, 25, 25, 0],
  逐年递增: [10, 20, 30, 40, 0],
  三年归属: [33, 33, 34, 0, 0],
  首年全部: [100, 0, 0, 0, 0],
}

export function validInput(o) {
  if (!['merge', 'auto'].includes(o.taxMode)) return false
  if ((o.options || o.shares) && !o.price) return false
  if (!ratings.every((k) => Number.isInteger(o[k]) && o[k] >= 1 && o[k] <= 10)) return false
  return Object.entries(fields).every(([key, [, unit, max = 1e9, min = 0, step = 0.01]]) => {
    if (choices[key]) return Object.hasOwn(choices[key], o[key])
    if (unit === 'text') return o[key].length <= max
    return o[key] >= min && o[key] <= max && (step !== 1 || Number.isInteger(o[key]))
  })
}

function input(key, value, name) {
  const [label, unit, max = 1e9, min = 0, step = 0.01] = fields[key]
  const attr = `name="${key}" id="f-${key}"`
  const title = `<label for="f-${key}">${label}${key === 'monthly' ? '（必填）' : ''}</label>`
  let field
  if (choices[key]) {
    field = `<select ${attr}>${Object.entries(choices[key])
      .map(([k, v]) => `<option value="${k}" ${k === String(value) ? 'selected' : ''}>${v}</option>`)
      .join('')}</select>`
  } else if (unit === 'text') {
    const placeholder = {
      company: '默认用 ' + name,
      role: '如 产品经理 P7',
      city: '如 上海',
      note: '如 试用期、调薪约定、股权回购条款',
    }
    field = `<input ${attr} type="text" maxlength="${max}" placeholder="${esc(placeholder[key])}" value="${esc(value)}">`
  } else if (key === 'monthly') {
    field = `<input ${attr} type="text" maxlength="48" inputmode="decimal" required placeholder="如 30000 或 3万" value="${value || ''}">`
  } else {
    const base = key === 'socialBase' || key === 'fundBase'
    const fx = key === 'fx'
    const zero =
      ['socialRate', 'fundRate', 'chance', 'commute', 'leave'].includes(key) ||
      (key === 'strike' && value === 0)
    field = `<div class="numeric"><input ${attr} type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${value || (zero ? '0' : '')}" placeholder="${base ? '跟随月薪' : fx ? '填汇率' : key === 'strike' ? '必填' : '0'}" ${min > 0 ? 'required' : ''}><span>${unit}</span></div>`
  }
  return `<div class="field ${key === 'note' ? 'full' : ''}">${title}${field}</div>`
}

function range(label, name, value, max, min = 0) {
  return `<label class="range"><span>${label}</span><input type="range" min="${min}" max="${max}" name="${name}" value="${value}"><output>${value}</output></label>`
}

function vesting(values) {
  const plan = Object.keys(plans).find((k) => String(plans[k]) === String(values)) || '自定义'
  return `<div class="full vest">
    <label for="plan">归属计划</label>
    <select id="plan" name="plan">${[...Object.keys(plans), '自定义'].map((k) => `<option ${k === plan ? 'selected' : ''}>${k}</option>`).join('')}</select>
    <p class="muted" id="vest-sum"></p>
    <div class="years">${values
      .slice(0, 4)
      .map(
        (v, i) =>
          `<label>第 ${i + 1} 年<span class="numeric"><input type="number" inputmode="decimal" name="v${i}" min="0" max="100" step="0.01" value="${v}"><span>%</span></span></label>`,
      )
      .join('')}</div>
  </div>`
}

function section(symbol, label, body, summary = '', open = false) {
  return `<details ${open ? 'open' : ''}><summary>${icon(symbol, 18)}<span>${label}</span>${summary ? `<small id="${summary}"></small>` : ''}${icon('chevron-down')}</summary>${body}</details>`
}

function check(name, label, on) {
  return `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}>${label}</label>`
}

export function editor(o, title, name, space) {
  const fieldsFor = (...keys) =>
    keys.map((key) => input(key, key === 'strike' && !o.options ? '' : o[key], name)).join('')
  const grid = (...keys) => `<div class="fields">${fieldsFor(...keys)}</div>`
  return `<div class="dialog-head"><h2 id="title">${title}</h2><span class="space-label">${space}</span>${closeButton()}</div>
    <form id="editor" autocomplete="off" novalidate data-name="${esc(name)}">
      <div class="body">
        <div id="restored" hidden>已恢复未保存的内容<button type="button" class="link" data-act="discard">放弃草稿</button></div>
        ${section(
          'wallet',
          '基本薪酬',
          `
          ${grid('monthly', 'company')}
          <p class="muted salary-hint" id="salary-hint"></p>
          ${grid('months', 'bonus')}
          <div id="tax-row">${check('eligible', '符合全年一次性奖金条件，自动选择较低个税', o.taxMode === 'auto')}<p class="muted" id="tax-info"></p></div>`,
          'salary-summary',
          true,
        )}
        ${section(
          'chart-pie',
          '股票与期权',
          `
          <div class="toggles">${check('stock', '股票 / RSU', o.grant || o.shares)}${check('option', '期权', o.options)}</div>
          <div class="fields" id="equity-fields">
            ${fieldsFor('currency', 'fx')}
            <div class="field" id="basis-row"><label for="basis">股票按什么填</label>
              <select id="basis" name="basis"><option value="grant">授予总值</option><option value="shares" ${o.shares ? 'selected' : ''}>股数 × 股价</option></select>
            </div>
            ${fieldsFor('grant', 'shares', 'price', 'options', 'strike', 'chance')}
            <p class="muted full" id="option-info"></p>
            ${fieldsFor('stockChange')}
            ${vesting(o.vest)}
            <p class="muted full" id="equity-info"></p>
          </div>`,
          'equity-summary',
        )}
        ${section('landmark', '五险一金与个税', `<p class="hint">缴费基数留空或填 0 随月薪。比例为试算值，请按缴费记录核对当地上下限和税前可扣金额。单位缴费仅计入公积金账户。</p>${grid('socialBase', 'socialRate', 'fundBase', 'fundRate', 'extraFund', 'employerFund', 'deduction')}`, 'insurance-summary')}
        ${section('wallet', '签字费、补贴与涨薪', grid('sign', 'subsidy', 'raise', 'firstYear'), 'extras-summary')}
        ${section(
          'briefcase-business',
          '工作与生活',
          `${grid('city', 'role', 'hours', 'days', 'commute', 'leave', 'rent', 'expense')}
          <h3>个人评价 · 满分 10 分</h3>${ratings.map((key, i) => range(dimensions[i + 3], key, o[key], 10, 1)).join('')}${fieldsFor('note')}`,
          'life-summary',
        )}
      </div>
      <div class="dialog-actions"><p id="estimate" aria-live="polite"></p><button type="button" class="btn" data-act="close">取消</button><button class="btn brand-btn" type="submit">保存 Offer</button></div>
    </form>`
}

export function commitSalary(form) {
  const el = form.elements
  const parsed = parseSalary(el.monthly.value)
  if (parsed) for (const [key, value] of Object.entries(parsed)) el[key].value = value
}

function visible(group, yes) {
  group.hidden = !yes
  group.querySelectorAll('input,select').forEach((input) => (input.disabled = !yes))
}

function configure(form, bonus) {
  const el = form.elements
  const stock = el.stock.checked
  const option = el.option.checked
  const shares = stock && el.basis.value === 'shares'
  visible(form.querySelector('#tax-row'), bonus > 0 && +el.firstYear.value <= 2027)
  visible(form.querySelector('#equity-fields'), stock || option)
  if (!stock && !option) return
  const currency = el.currency.value
  const unit = { CNY: '元', USD: '美元', HKD: '港元', other: '原币' }[currency]
  for (const key of ['grant', 'price', 'strike'])
    el[key].nextElementSibling.textContent = unit + (key === 'grant' ? '' : '/股')
  for (const [key, yes] of Object.entries({
    basis: stock,
    grant: stock && !shares,
    shares,
    price: shares || option,
    options: option,
    strike: option,
    chance: option,
    fx: currency !== 'CNY',
  })) {
    visible(el[key].closest('.field'), yes)
  }
  const hint = form.querySelector('#option-info')
  hint.hidden = !option
  hint.textContent = +el.chance.value
    ? '按每份期权对应一股计算，扣除行权成本。'
    : '兑现概率为 0%，预期总包暂不计期权。'
  visible(form.querySelector('.years'), el.plan.value === '自定义')
}

function schedule(form) {
  const el = form.elements
  const plan = plans[el.plan.value]
  const parts = plan || Array.from({ length: 4 }, (_, i) => Number(el['v' + i].value))
  const rest = Number((100 - parts.reduce((a, b) => a + b, 0)).toFixed(2))
  const hint = form.querySelector('#vest-sum')
  hint.classList.toggle('error', rest < 0)
  hint.textContent = plan
    ? '逐年归属 ' + plan.map((v) => v + '%').join(' / ')
    : rest < 0
      ? '前四年超出 ' + -rest + '%，请调低比例'
      : '第 5 年自动补足剩余 ' + rest + '%'
  el.v0.setCustomValidity(rest < 0 ? '前四年归属不能超过 100%' : '')
  return plan || [...parts, rest]
}

export function readOffer(form, report = false) {
  const el = form.elements
  const parsed = parseSalary(el.monthly.value)
  configure(form, parsed?.bonus ?? Number(el.bonus.value))
  const values = { ...blankOffer }
  for (const key of [...Object.keys(fields), ...ratings]) {
    if (!el[key].disabled)
      values[key] = typeof blankOffer[key] === 'string' ? el[key].value.trim() : Number(el[key].value)
  }
  Object.assign(values, parsed)
  values.company ||= form.dataset.name
  values.taxMode = !el.eligible.disabled && el.eligible.checked ? 'auto' : 'merge'
  if (!el.plan.disabled) values.vest = schedule(form)
  el.monthly.setCustomValidity(parsed ? '' : '请输入有效月薪，如 30000 或 30k × 12 + 3')
  for (const key of ['grant', 'shares', 'options', 'price']) {
    el[key].setCustomValidity(!el[key].disabled && !values[key] ? '请填写' + fields[key][0] : '')
  }
  el.chance.required = !el.chance.disabled
  el.strike.setCustomValidity(
    !el.strike.disabled && el.strike.value === '' ? '请填写行权价，免费行权请填 0' : '',
  )
  const issue = form.querySelector('input:invalid,select:invalid')
  if (issue) {
    if (report) {
      issue.closest('details').open = true
      issue.focus()
      issue.scrollIntoView({ block: 'center' })
      issue.reportValidity()
    }
    return null
  }
  return values
}

export function preview(form, year, scenario) {
  for (const slider of form.querySelectorAll('input[type=range]'))
    slider.nextElementSibling.value = slider.value
  const el = form.elements
  const o = readOffer(form)
  const parsed = parseSalary(el.monthly.value)
  const set = (id, value) => (form.querySelector('#' + id).textContent = value)
  const monthly = parsed?.monthly
  set(
    'salary-hint',
    parsed
      ? `月薪 ${yuan(monthly)} · 固定 ${parsed.months ?? el.months.value} 薪 + 浮动 ${parsed.bonus ?? +el.bonus.value} 个月`
      : '可粘贴 30k × 12 + 3，自动拆成月薪、固定薪数和浮动年终奖。',
  )
  set('salary-summary', monthly ? yuan(monthly) + '/月' : '')
  set(
    'extras-summary',
    +el.sign.value ? `首年 +${yuan(+el.sign.value)}` : +el.raise.value ? `年涨薪 ${el.raise.value}%` : '',
  )
  set(
    'life-summary',
    `${el.hours.value} 小时 · ${choices.days[el.days.value]} · 单程 ${+el.commute.value} 分钟`,
  )
  set('insurance-summary', monthly ? '' : '试算比例可调整')
  set('equity-summary', '')
  set('tax-info', '')
  set('equity-info', '')
  const output = form.querySelector('#estimate')
  if (!o) {
    const issue = form.querySelector('input:invalid,select:invalid')
    output.textContent =
      issue === el.monthly && !issue.value
        ? '输入月薪，立即试算'
        : issue.validity.customError
          ? issue.validationMessage
          : '请检查' + (fields[issue.name]?.[0] || '归属比例') + '的取值'
    return
  }
  const r = calculate(o, year, scenario)
  const first = calculate(o)
  set('insurance-summary', `试算 ${yuan((first.social + first.fund) / 12)}/月`)
  if (first.separate !== null)
    set(
      'tax-info',
      first.split
        ? '首年预期单独计税，少缴 ' + yuan(first.merged - first.separate)
        : '首年预期并入综合所得更合适',
    )
  if (o.grant || o.shares || o.options) {
    set('equity-summary', '首年预期 ' + yuan(first.equity))
    const parts = [
      o.grant || o.shares ? '股票 ' + yuan(first.rsu) : '',
      o.options ? '期权 ' + yuan(first.option) : '',
    ].filter(Boolean)
    set('equity-info', `首年预期归属${parts.join('，')}。股权为税前估值，不计入税后现金。`)
  }
  output.innerHTML = `${scenarios[scenario]} · 第 ${year} 年总包 <b>${yuan(r.gross)}</b><br>税后现金 <b>${yuan(r.net)}</b>`
}

export function preferences(weights) {
  const selected = Object.keys(presets).find((k) => String(presets[k]) === String(weights))
  return `<div class="dialog-head"><h2 id="title">评分偏好</h2>${closeButton()}</div>
    <form id="prefs"><div class="body">
      ${segment('preset', Object.fromEntries(Object.keys(presets).map((k) => [k, k])), selected, '偏好预设')}
      <div id="ranking" aria-live="polite"></div>
      ${section(
        'sliders-horizontal',
        '自定义权重',
        `<p class="hint">拖动调整重视程度，占比自动换算。成长、团队和稳定性来自每份 Offer 的个人评价。</p>
      ${dimensions.map((label, k) => range(label, 'w' + k, weights[k], 100)).join('')}`,
        '',
        !selected,
      )}
    </div><div class="dialog-actions"><button type="button" class="btn" data-act="close">取消</button><button class="btn brand-btn" type="submit">应用偏好</button></div></form>`
}
