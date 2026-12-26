import { blankOffer, compare, presets, scenarios } from './finance.js'
import { examples } from './example.js'
import { comparison, csv } from './comparison.js'
import { forecast } from './charts.js'
import { closeButton, editor, preferences, preview, readOffer } from './editor.js'
import { control, esc, icon, offerLabel, segment, yuan } from './ui.js'

const $ = (id) => document.getElementById(id)
const dialog = $('dialog')
const key = 'offer-lens-v2'
const initial = () => ({
  demo: true,
  samples: structuredClone(examples),
  mine: [],
  weights: presets.均衡,
  scenario: 'base',
  year: 1,
})
let storage = true
let data = initial()
let backup = null
try {
  const raw = localStorage.getItem(key)
  if (raw !== null) {
    try {
      const saved = JSON.parse(raw)
      if (saved && valid(saved)) data = saved
      else backup = raw
    } catch {
      backup = raw
    }
  }
} catch {
  storage = false
}

function valid(saved) {
  const offers = (list) =>
    Array.isArray(list) &&
    list.length <= 6 &&
    list.every(
      (o) =>
        o &&
        Object.keys(blankOffer).every((k) => typeof o[k] === typeof blankOffer[k]) &&
        Array.isArray(o.vest) &&
        o.vest.length === 5 &&
        o.vest.every(Number.isFinite) &&
        o.company.trim() &&
        o.hours > 0 &&
        [5, 5.5, 6].includes(o.days),
    )
  return (
    typeof saved.demo === 'boolean' &&
    offers(saved.mine) &&
    offers(saved.samples) &&
    Object.hasOwn(scenarios, saved.scenario) &&
    [1, 2, 3, 4, 5].includes(saved.year) &&
    Array.isArray(saved.weights) &&
    saved.weights.length === 6 &&
    saved.weights.some((n) => n > 0) &&
    saved.weights.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
  )
}

let page = 'compare'
let tab = 'income'
let metric = 'gross'
let editing
let fromDemo = false
let timer

const offers = () => (data.demo ? data.samples : data.mine)
const ranked = (weights = data.weights) => compare(offers(), data.year, data.scenario, weights)

function notify(text) {
  clearTimeout(timer)
  $('message').textContent = text
  $('message').classList.add('visible')
  timer = setTimeout(() => $('message').classList.remove('visible'), 3000)
}

function save(text) {
  try {
    if (backup !== null) {
      localStorage.setItem(key + '-backup-' + Date.now(), backup)
      backup = null
    }
    localStorage.setItem(key, JSON.stringify(data))
    storage = true
  } catch {
    storage = false
  }
  render()
  if (text || !storage) notify(storage ? text : '本地存储不可用，当前更改只在本页有效')
}

function render() {
  const rows = ranked()
  const overview = page === 'compare'
  $('main').classList.toggle('is-forecast', !overview)
  const count = offers().length
  $('header').innerHTML = `<div class="wrap navbar">
    <button class="brand" data-act="home"><img alt="" src="./assets/mark.svg">OfferLens</button>
    <nav>
      <button data-act="home" aria-current="${overview}">${icon('layout-grid')}对比总览</button>
      <button data-act="forecast" aria-current="${!overview}">${icon('chart-line')}五年趋势</button>
      <button data-act="preferences">${icon('sliders-horizontal')}偏好设置</button>
    </nav>
    <div class="tools"><span class="privacy ${storage ? '' : 'error'}">${icon(storage ? 'shield-check' : 'circle-alert', 16)}${storage ? '仅本地保存' : '未保存'}</span>
      ${control('help', 'circle-question-mark', '计算说明')}
      <button class="btn" data-act="export" title="${overview ? '导出当前年份的对比表' : '导出五年金额明细'}" ${count ? '' : 'disabled'}>${icon('download')}导出<span>对比</span></button>
    </div>
  </div>`
  $('main').innerHTML = `<div class="toolbar">
    <div class="title"><h1>${overview ? 'Offer 对比' : '五年趋势'}</h1>
      <div class="switcher">
        <button data-act="more" class="workspace" aria-expanded="false">${data.demo ? '示例数据' : '我的方案'}${icon('chevron-down', 14)}</button>
        <div class="menu" hidden>
          <button data-act="mine">${icon(data.demo ? 'briefcase-business' : 'check')}我的方案 · ${data.mine.length} 份</button>
          <button data-act="demo">${icon(data.demo ? 'check' : 'file-text')}示例数据 · ${data.samples.length} 份</button>
          <button data-act="reset">${icon('rotate-ccw')}重置示例</button>
        </div>
      </div>
    </div>
    <div class="actions">
    ${overview && count ? `<label class="year"><select id="year" aria-label="对比年份">${[1, 2, 3, 4, 5].map((y) => `<option value="${y}" ${data.year === y ? 'selected' : ''}>第 ${y} 年</option>`).join('')}</select>${icon('chevron-down', 15)}</label>` : ''}
    ${count ? segment('scenario', scenarios, data.scenario, '薪酬情景') : ''}
    <button class="btn brand-btn" data-act="add">${icon('plus', 19)}添加 Offer</button>
    </div>
  </div>
  ${
    !count
      ? `<section class="panel empty">${icon('briefcase-business', 42)}<h2>添加第一份 Offer</h2>
    <p>先填公司和月薪，再补充股票、奖金和通勤。数据仅保存在当前浏览器。</p>
    <button class="btn brand-btn" data-act="add">${icon('plus')}添加 Offer</button>
    <button class="link" data-act="demo">查看示例</button></section>`
      : overview
        ? comparison(rows, tab, data.weights)
        : forecast(rows, data.scenario, metric)
  }`
}

function show(html, type = '') {
  dialog.className = type
  dialog.innerHTML = html
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}

function panel(title, html, action = '') {
  show(`<div class="dialog-head"><h2 id="title">${esc(title)}</h2>${closeButton()}</div>
    <div class="body prose">${html}</div>${action ? `<div class="dialog-actions">${action}</div>` : ''}`)
}

function edit(index, duplicate = false, own = false) {
  if ((index == null || duplicate) && (own ? data.mine : offers()).length >= 6) {
    notify('可同时比较 6 份 Offer，请先移除一份')
    return
  }
  editing = duplicate ? null : index
  fromDemo = own
  const o = { ...(index == null ? blankOffer : offers()[index]) }
  if (duplicate) o.company = o.company.slice(0, 24) + ' 副本'
  show(editor(o, duplicate ? '复制 Offer' : index == null ? '添加 Offer' : '编辑 Offer'), 'wide')
  preview($('editor'), data.year, data.scenario)
  if (index == null || duplicate) $('f-company').focus()
}

function readWeights() {
  return Array.from($('prefs').querySelectorAll('input'), (el) => Number(el.value))
}

function updatePrefs() {
  const weights = readWeights()
  const total = weights.reduce((a, b) => a + b)
  const rows = total ? ranked(weights) : []
  const form = $('prefs')
  form.querySelectorAll('input').forEach((el) => (el.nextElementSibling.value = el.value))
  form
    .querySelectorAll('[data-act=preset]')
    .forEach((el) => el.setAttribute('aria-pressed', String(presets[el.dataset.key]) === String(weights)))
  form.querySelector('[type=submit]').disabled = !total
  $('ranking').innerHTML = !total
    ? '至少保留一项权重'
    : rows
        .map(
          (r, i) =>
            `<div class="${r.best ? 'high' : ''}"><span>${esc(offerLabel(rows, i))}</span><b>${r.score.toFixed(1)} 分</b></div>`,
        )
        .join('')
}

function breakdown(index) {
  const r = ranked()[index]
  const line = (label, v) => `<div class="line"><span>${label}</span><b>${yuan(v)}</b></div>`
  panel(
    r.offer.company + ' · 第 ' + data.year + ' 年',
    `
    <h3>${scenarios[data.scenario]}情景 · 总包</h3>
    ${line('固定薪资和补贴', r.fixed)}${line('年终奖', r.bonus)}${line('签字费', r.sign)}
    ${line('当年归属股票', r.rsu)}${line('期权估值', r.option)}${line('税前总包', r.gross)}
    <h3>${r.calendar} 年 · 现金</h3>
    ${line('税前现金', r.cash)}${line('个人社保', -r.social)}${line('个人公积金', -r.fund)}
    ${line('现金个税 · ' + (r.split ? '年终奖单独计税' : '合并计税'), -r.tax)}
    ${line('税后现金', r.net)}${line('房租与其他支出', r.free - r.net)}${line('年现金结余', r.free)}
    ${line('另计公积金入账 · 个人及单位', r.fundTotal)}
    ${r.separate !== null ? `<p>合并计税 ${yuan(r.merged)}，单独计税 ${yuan(r.separate)}。已采用较低税额。</p>` : ''}
    <p>股权均为税前估值，不计入现金。综合分按当前偏好和候选 Offer 计算。</p>`,
    `<button class="btn" data-act="help">计算说明</button><button class="btn brand-btn" data-act="edit" data-index="${index}">编辑 Offer</button>`,
  )
}

function help() {
  panel(
    '计算说明',
    `
    <h3>总包与现金</h3><p>金额统一折为人民币。固定薪资包含固定薪数和 12 个月应税补贴，奖金包含浮动年终奖和首年签字费。税前总包再加当年归属的股票与期权估值。示例均为虚构，不代表企业实际待遇。</p>
    <h3>情景假设</h3><p>保底只算固定薪资、补贴和已约定的签字费。预期按填写的奖金月数、股价变化和兑现概率计算。乐观按预期奖金的 1.5 倍、调整后股价的 1.3 倍、期权全部兑现计算。情景用于试算，不保证兑现。</p>
    <h3>股票与期权</h3><p>股票价值按整笔授予金额、股价变化、当年归属比例和汇率相乘。期权只取股价高于行权价的差额，再乘当年归属份数、兑现概率和汇率。默认不续授。归属不代表可以出售，股权税费未估算。</p>
    <h3>现金到手</h3><p>仅适用于中国大陆居民个人的全年工资估算。现金减去个人社保、公积金和现金个税，即为税后现金。再扣房租和其他支出得到现金结余。个人缴费按输入值全额税前扣除，须自行确认基数上限、比例和可抵扣额度。</p>
    <p>按<a href="https://www.chinatax.gov.cn/n810219/n810744/n3752930/n3752974/c3970366/content.html" target="_blank" rel="noreferrer">个人所得税法</a>，年减除费用 6 万元，再扣个人缴费和专项附加扣除。<a href="https://shanghai.chinatax.gov.cn/tax/zcfw/rdwd/202501/t474844.html" target="_blank" rel="noreferrer">符合条件的全年一次性奖金</a>可启用择低，至 2027 年底，之后按合并估算。未计其他收入、部分年度和特殊优惠。实际以工资单和汇算为准。</p>
    <h3>时间与评分</h3><p>实际时薪为税后现金除以工作及通勤时数。按<a href="https://app.www.gov.cn/govdata/gov/202501/02/523227/article.html" target="_blank" rel="noreferrer">双休全年 248 天</a>，大小周加 26 天，单休加 52 天，再减年假。</p>
    <p>总包与结余以最高值为 100 分，结余有负值时全组平移至最低为零，同值同分。时间取最短工时与各自工时之比。其余三项个人评分乘 10。综合分按所选权重加权平均，保留一位小数。并列时同时推荐。</p>
    <h3>数据保存在本机</h3><p>示例与个人方案独立保存。清除浏览器数据会丢失本地记录，请避免在公用电脑上填写真实信息。仅 GitHub Pages 正式域名加载 Umami 访问统计。导出文件包含薪酬和备注，请妥善保管。</p>`,
  )
}

function exportFile() {
  const url = URL.createObjectURL(
    new Blob([csv(ranked(), page === 'forecast', data.scenario)], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = `Offer对比-${page === 'compare' ? '第' + data.year + '年' : '五年'}-${scenarios[data.scenario]}.csv`
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function hideMenus() {
  document.querySelectorAll('.menu:not([hidden])').forEach((menu) => {
    menu.hidden = true
    menu.previousElementSibling.setAttribute('aria-expanded', false)
  })
}

document.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-act]')
  const menu = btn?.nextElementSibling
  const opened = btn?.getAttribute('aria-expanded') === 'true'
  hideMenus()
  if (!btn) return
  event.preventDefault()
  const { act, key } = btn.dataset
  const index = Number(btn.closest('[data-index]')?.dataset.index)
  switch (act) {
    case 'more':
      menu.hidden = opened
      btn.setAttribute('aria-expanded', !opened)
      break
    case 'home':
    case 'forecast':
      page = act === 'home' ? 'compare' : 'forecast'
      render()
      break
    case 'help':
      help()
      break
    case 'export':
      exportFile()
      break
    case 'tab':
      tab = key
      render()
      break
    case 'metric':
      metric = key
      render()
      break
    case 'scenario':
      data.scenario = key
      save()
      break
    case 'demo':
    case 'mine':
      data.demo = act === 'demo'
      save()
      break
    case 'add':
      if (data.demo) {
        panel(
          '添加 Offer',
          '<p>当前是虚构示例。个人方案与示例分开保存。</p>',
          `<button class="btn" data-act="sampleAdd">加入示例对比</button><button class="btn brand-btn" data-act="ownAdd">添加到我的方案</button>`,
        )
      } else edit(null)
      break
    case 'ownAdd':
    case 'sampleAdd':
      dialog.close()
      edit(null, false, act === 'ownAdd')
      break
    case 'breakdown':
      breakdown(index)
      break
    case 'edit':
      edit(index)
      break
    case 'duplicate':
      edit(index, true)
      break
    case 'delete':
    case 'reset':
      panel(
        act === 'reset' ? '重置示例数据？' : '删除这份 Offer？',
        act === 'reset'
          ? '<p>将恢复三份初始示例，保留「我的方案」中的全部数据。</p>'
          : `<p>将从当前方案中移除「${esc(offers()[index].company)}」，此操作无法撤销。</p>`,
        `<button class="btn" data-act="close">取消</button><button class="btn red" data-act="confirm" data-index="${index}" data-key="${act}">${act === 'reset' ? '重置示例' : '确认删除'}</button>`,
      )
      break
    case 'confirm':
      if (key === 'reset') data.samples = structuredClone(examples)
      else offers().splice(index, 1)
      dialog.close()
      save(key === 'reset' ? '已重置示例' : '已删除')
      break
    case 'close':
      dialog.close()
      break
    case 'schedule':
      key.split(',').forEach((v, i) => ($('editor').elements['v' + i].value = v))
      preview($('editor'), data.year, data.scenario)
      break
    case 'preferences':
      show(preferences(data.weights))
      updatePrefs()
      break
    case 'preset':
      presets[key].forEach((n, i) => ($('prefs').elements['w' + i].value = n))
      updatePrefs()
      break
  }
})

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideMenus()
})
document.addEventListener('change', (event) => {
  if (event.target.id === 'year') {
    data.year = Number(event.target.value)
    save()
  }
})
matchMedia('(max-width: 760px)').addEventListener('change', () => {
  if (page === 'forecast') render()
})
dialog.addEventListener('input', (event) => {
  if ($('editor')) {
    if (event.target.name === 'currency' && event.target.value !== 'CNY') $('f-fx').value = ''
    preview($('editor'), data.year, data.scenario)
  } else if ($('prefs')) updatePrefs()
})
dialog.addEventListener('submit', (event) => {
  event.preventDefault()
  if ($('editor')) {
    const result = readOffer($('editor'), true)
    if (!result) return
    if (fromDemo) data.demo = false
    if (editing == null) offers().push(result)
    else offers()[editing] = result
    page = 'compare'
  } else data.weights = readWeights()
  dialog.close()
  save('已保存')
})

render()

if (backup !== null) notify('无法读取旧方案，保存前会先备份原始数据')
else if (!storage) notify('无法读取本地存储，离开前请导出对比')
