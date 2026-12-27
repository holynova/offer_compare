import { exportPlans, readPlans } from './backup.js'
import { blankOffer, compare, presets, scenarios } from './finance.js'
import { examples } from './example.js'
import { comparison, csv } from './comparison.js'
import { forecast } from './charts.js'
import { remember, lastChange, replay, clearHistory } from './changes.js'
import { getDraft, setDraft, restoreDraft } from './drafts.js'
import {
  closeButton,
  commitSalary,
  editor,
  preferences,
  preview,
  readOffer,
  validInput,
} from './editor.js?v=2.1.1'
import { control, esc, icon, offerLabel, segment, yuan } from './ui.js'

const $ = (id) => document.getElementById(id)
const dialog = $('dialog')
const key = 'offer-lens-v2'
const newId = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16).padStart(8, '0')).join('')
const freshSamples = () => examples.map((o) => ({ ...o, id: newId() }))
function identify(saved) {
  for (const field of ['mine', 'samples']) {
    saved[field].forEach((offer, index) => (offer.id ??= field + '-' + index))
  }
  return saved
}
const initial = () =>
  identify({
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
let current = null
try {
  const raw = localStorage.getItem(key)
  current = raw
  if (raw !== null) {
    try {
      const saved = JSON.parse(raw)
      if (saved && valid(saved)) data = identify(saved)
      else backup = raw
    } catch {
      backup = raw
    }
  }
} catch {
  storage = false
}

const viewKey = key + '-view'
function rememberView() {
  const { demo, year, scenario } = data
  try {
    sessionStorage.setItem(viewKey, JSON.stringify({ demo, year, scenario }))
  } catch {}
}
try {
  const view = JSON.parse(sessionStorage.getItem(viewKey))
  if (current && backup === null && view && validView(view)) {
    data.demo = view.demo
    data.year = view.year
    data.scenario = view.scenario
  }
} catch {}
rememberView()

function validView({ demo, year, scenario }) {
  return typeof demo === 'boolean' && Object.hasOwn(scenarios, scenario) && [1, 2, 3, 4, 5].includes(year)
}

function valid(saved) {
  const offers = (list) =>
    Array.isArray(list) &&
    list.length <= 6 &&
    new Set(list.map((o, i) => o?.id ?? i)).size === list.length &&
    list.every(
      (o) =>
        o &&
        Object.keys(blankOffer).every((k) => typeof o[k] === typeof blankOffer[k]) &&
        Array.isArray(o.vest) &&
        o.vest.length === 5 &&
        o.vest.every((n) => Number.isFinite(n) && n >= 0 && n <= 100) &&
        Object.keys(blankOffer).every(
          (k) => typeof blankOffer[k] !== 'number' || (Number.isFinite(o[k]) && Math.abs(o[k]) <= 1e9),
        ) &&
        (o.id == null || (typeof o.id === 'string' && o.id.length > 0)) &&
        o.fx > 0 &&
        (o.currency !== 'CNY' || o.fx === 1) &&
        !(o.grant && o.shares) &&
        (!(o.grant || o.shares || o.options) ||
          Math.abs(o.vest.reduce((a, b) => a + b, 0) - 100) < 0.00001) &&
        o.monthly > 0 &&
        o.leave <= 180 &&
        o.commute >= 0 &&
        ['CNY', 'USD', 'HKD', 'other'].includes(o.currency) &&
        o.company.trim() &&
        o.hours > 0 &&
        [5, 5.5, 6].includes(o.days),
    )
  return (
    validView(saved) &&
    offers(saved.mine) &&
    offers(saved.samples) &&
    Array.isArray(saved.weights) &&
    saved.weights.length === 6 &&
    saved.weights.some((n) => n > 0) &&
    saved.weights.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
  )
}

let page = 'compare'
let tab = 'income'
let metric = 'gross'
let editState
let detailId
let sourceButton
let timer

const offers = () => (data.demo ? data.samples : data.mine)
const ranked = (weights = data.weights) => compare(offers(), data.year, data.scenario, weights)

function notify(text, action, label) {
  clearTimeout(timer)
  const message = $('message')
  message.innerHTML = esc(text) + (action ? `<button data-act="${action}">${label}</button>` : '')
  message.classList.add('visible')
  timer = setTimeout(
    () => {
      message.classList.remove('visible')
      message.replaceChildren()
    },
    action ? 6000 : 3300,
  )
}

function save(text, undoable = false) {
  rememberView()
  try {
    if (backup !== null) {
      localStorage.setItem(key + '-backup-' + Date.now(), backup)
      backup = null
    }
    const json = JSON.stringify(data)
    localStorage.setItem(key, json)
    current = json
    storage = true
  } catch {
    storage = false
  }
  render()
  if (!storage) notify('本地存储不可用，当前更改只在本页有效')
  else if (text) notify(text, undoable ? 'undo' : null, '撤销')
}

// 其他标签页已写入时先同步。正在编辑的原件在保存前另行核对。
function sync() {
  let raw
  try {
    raw = localStorage.getItem(key)
  } catch {
    return
  }
  if (raw === current) return
  let fresh
  try {
    fresh = raw === null ? initial() : JSON.parse(raw)
  } catch {
    return
  }
  if (!fresh || !valid(fresh)) return
  current = raw
  identify(fresh)
  const shared = ['mine', 'samples', 'weights']
  if (shared.every((k) => JSON.stringify(data[k]) === JSON.stringify(fresh[k]))) return
  for (const k of shared) data[k] = fresh[k]
  backup = null
  clearHistory()
  render()
  if (dialog.open && dialog.querySelector('[data-act=detail-help],#help-back')) {
    const index = offers().findIndex((o) => o.id === detailId)
    if (index < 0) {
      dialog.close()
      notify('这份方案已在其他页面移除')
      return
    }
    if (!dialog.querySelector('#help-back')) breakdown(index)
  }
  if (dialog.open && $('prefs')) updatePrefs()
  notify('已同步其他页面的更改')
}
window.addEventListener('storage', (event) => {
  if (event.key === key || event.key === null) sync()
})

function reconnect() {
  const el = document.activeElement
  if (!el?.matches('#header button,#main button,#year')) return () => {}
  const selector = el.id
    ? '#' + el.id
    : `[data-act="${el.dataset.act}"]` + (el.dataset.key ? `[data-key="${el.dataset.key}"]` : '')
  const idx = [...document.querySelectorAll(selector)].indexOf(el)
  return () => document.querySelectorAll(selector)[idx]?.focus({ preventScroll: true })
}
const hasEquity = (o) => Boolean(o.grant || o.shares || o.options)
const space = () => (data.demo ? 'samples' : 'mine')
const addKey = JSON.stringify(['mine', 'add', null])

function render() {
  const refocus = reconnect()
  const scrollLeft = document.querySelector('.details .scroll')?.scrollLeft
  const rows = ranked()
  const list = offers()
  const equity = list.some(hasEquity)
  const variable = equity || list.some((o) => o.bonus)
  const annual = variable || list.some((o) => o.raise || o.sign || o.taxMode === 'auto')
  if (!rows.length) page = 'compare'
  if ((tab === 'equity' && !equity) || (tab === 'score' && rows.length < 2)) tab = 'income'
  if ((metric === 'equity' && !equity) || (metric === 'free' && !list.some((o) => o.rent || o.expense)))
    metric = 'gross'
  const add = `<button class="btn brand-btn" data-act="add">${icon('plus', 19)}${getDraft(addKey) ? '继续填写' : '添加 Offer'}</button>`
  const history = [false, true]
    .map((redo) => {
      const label = lastChange(redo)?.label
      const title = (redo ? '重做' : '撤销') + (label || '')
      return label
        ? `<button class="link history" aria-label="${title}" title="${title}" data-act="${redo ? 'redo' : 'undo'}">${icon('rotate-ccw', 15)}<span>${redo ? '重做' : '撤销'}</span></button>`
        : ''
    })
    .join('')
  const overview = page === 'compare'
  $('main').classList.toggle('is-forecast', !overview)
  const count = offers().length
  $('header').innerHTML = `<div class="wrap navbar">
    <button class="brand" data-act="home"><img alt="" src="./assets/mark.svg">OfferLens</button>
    ${
      count
        ? `<nav>
      <button data-act="home" aria-current="${overview}">${icon('layout-grid')}对比总览</button>
      <button data-act="forecast" aria-current="${!overview}">${icon('chart-line')}五年趋势</button>
      ${count > 1 ? `<button data-act="preferences">${icon('sliders-horizontal')}评分偏好</button>` : ''}
    </nav>`
        : ''
    }
    <div class="tools">${history}<span class="privacy ${storage ? '' : 'error'}">${icon(storage ? 'shield-check' : 'circle-alert', 16)}${storage ? '仅本地保存' : '未保存'}</span>
      ${control('help', 'circle-question-mark', '计算说明')}
      ${count ? `<button class="btn" data-act="export" title="${overview ? '导出当前年份的对比表' : '导出五年金额明细'}">${icon('download')}导出<span>${overview ? '对比' : '五年'}</span></button>` : ''}
    </div>
  </div>`
  $('main').innerHTML = `<div class="toolbar">
    <div class="title"><h1>${overview ? 'Offer 对比' : '五年趋势'}</h1>
      <div class="switcher">
        <button data-act="more" class="workspace" aria-expanded="false">${data.demo ? '示例数据' : '我的方案'}${icon('chevron-down', 14)}</button>
        <div class="menu" hidden>
          <button data-act="mine">${icon(data.demo ? 'briefcase-business' : 'check')}我的方案 · ${data.mine.length} 份</button>
          <button data-act="transfer">${icon('download')}备份与迁移</button>
          <button data-act="demo">${icon(data.demo ? 'check' : 'file-text')}示例数据 · ${data.samples.length} 份</button>
          ${data.demo && JSON.stringify(data.samples.map(({ id, ...o }) => o)) !== JSON.stringify(examples) ? `<button data-act="reset">${icon('rotate-ccw')}重置示例</button>` : ''}
        </div>
      </div>
    </div>
    <div class="actions">
    ${overview && count && (annual || data.year !== 1) ? `<label class="year"><select id="year" aria-label="对比年份">${[1, 2, 3, 4, 5].map((y) => `<option value="${y}" ${data.year === y ? 'selected' : ''}>第 ${y} 年</option>`).join('')}</select>${icon('chevron-down', 15)}</label>` : ''}
    ${variable ? segment('scenario', scenarios, data.scenario, '薪酬情景') : ''}
    ${count ? (data.mine.length < 6 ? add : `<span class="muted limit">我的方案已满 6 份</span>`) : ''}
    </div>
  </div>
  ${
    !count
      ? `<section class="panel empty">${icon('briefcase-business', 42)}<h2>${data.demo ? '示例已清空' : '添加第一份 Offer'}</h2>
    <p>填入月薪就能试算。方案只保存在当前浏览器。</p>
    ${data.mine.length < 6 ? add : ''}
    ${data.demo || !data.samples.length ? '<button class="link" data-act="reset">恢复示例</button>' : '<button class="link" data-act="demo">查看示例</button>'}</section>`
      : overview
        ? comparison(rows, tab, data.weights)
        : forecast(rows, data.scenario, metric)
  }`
  if (scrollLeft && document.querySelector('.details .scroll'))
    document.querySelector('.details .scroll').scrollLeft = scrollLeft
  refocus()
}

function show(html, type = '') {
  if (!dialog.open) sourceButton = document.activeElement
  $('message').classList.remove('visible')
  $('message').replaceChildren()
  dialog.className = type
  dialog.innerHTML = html
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}

function panel(title, html, action = '') {
  show(`<div class="dialog-head"><h2 id="title">${esc(title)}</h2>${closeButton()}</div>
    <div class="body prose">${html}</div>${action ? `<div class="dialog-actions">${action}</div>` : ''}`)
}

function edit(index, duplicate = false) {
  const original = index == null ? null : offers()[index]
  const field = index == null ? 'mine' : space()
  if ((index == null || duplicate) && data[field].length >= 6)
    return notify('我的方案已满 6 份，请先移除一份')
  const id = JSON.stringify([field, duplicate ? 'duplicate' : index == null ? 'add' : 'edit', original?.id])
  const version = getDraft(id)?.version ?? JSON.stringify(original)
  editState = {
    field,
    id,
    original,
    version,
    duplicate,
    asNew: duplicate || !original,
    first: field === 'mine' && !data.mine.length,
  }
  const o = { ...(original || blankOffer) }
  if (duplicate) o.company = o.company.slice(0, 24) + ' 副本'
  let n = 1
  while (data[field].some((v) => v.company === 'Offer ' + n)) n++
  const defaultName = original?.company || 'Offer ' + n
  show(
    editor(
      o,
      duplicate ? '复制 Offer' : index == null ? '添加 Offer' : '编辑 Offer',
      defaultName,
      field === 'mine' ? '我的方案' : '示例数据',
    ),
    'wide',
  )
  const form = $('editor')
  form.dataset.rates = JSON.stringify({ [o.currency]: o.fx })
  form.dataset.version = version
  restoreDraft(id, form)
  if (!editState.asNew && JSON.stringify(original) !== version) {
    $('restored').firstChild.textContent = '原件已修改，草稿将另存一份'
    editState.asNew = true
    form.querySelector('[type=submit]').textContent = '保存为新 Offer'
  }
  refreshEstimate(form)
  if (index == null || duplicate) $(duplicate ? 'f-company' : 'f-monthly').focus({ preventScroll: true })
}

function refreshEstimate(form) {
  const first = editState.first
  preview(form, first ? 1 : data.year, first ? 'base' : data.scenario)
}

function closePanel() {
  if (dialog.querySelector('#help-back')) return breakdown(offers().findIndex((o) => o.id === detailId))
  const draft = $('editor') && getDraft(editState.id)
  dialog.close()
  dialog.replaceChildren()
  if (draft) {
    render()
    notify('草稿已保留在当前标签页', 'resume', '继续编辑')
  }
  if (sourceButton?.isConnected) sourceButton.focus({ preventScroll: true })
}

function readWeights() {
  return Array.from($('prefs').querySelectorAll('input'), (el) => Number(el.value))
}

function updatePrefs() {
  const weights = readWeights()
  const total = weights.reduce((a, b) => a + b)
  const rows = total ? ranked(weights) : []
  const form = $('prefs')
  form
    .querySelectorAll('input')
    .forEach((el) => (el.nextElementSibling.value = (total ? Math.round((100 * el.value) / total) : 0) + '%'))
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
  const rows = ranked()
  const r = rows[index]
  if (!r) return dialog.close()
  detailId = r.offer.id
  const line = (label, v, show = !!v) =>
    !show ? '' : `<div class="line"><span>${label}</span><b>${yuan(v)}</b></div>`
  panel(
    offerLabel(rows, index) + ' · 第 ' + data.year + ' 年',
    `
    <h3>${scenarios[data.scenario]}情景 · 总包</h3>
    ${line('固定薪资和补贴', r.fixed)}${line('年终奖', r.bonus)}${line('签字费', r.sign)}
    ${line('当年归属股票', r.rsu)}${line('期权估值', r.option)}${line('税前总包', r.gross, true)}
    <h3>${r.calendar} 年 · 现金</h3>
    ${line('税前现金', r.cash)}${line('个人社保', -r.social)}${line('个人公积金', -r.fund)}
    ${line('现金个税 · ' + (r.split ? '年终奖单独计税' : '合并计税'), -r.tax)}
    ${line('税后现金', r.net, true)}${line('房租与其他支出', r.free - r.net)}${line('年现金结余', r.free, r.free !== r.net)}
    ${line('另计公积金入账 · 个人及单位', r.fundTotal)}
    ${r.separate !== null ? `<p>合并计税 ${yuan(r.merged)}，单独计税 ${yuan(r.separate)}。已采用较低税额。</p>` : ''}
    ${hasEquity(r.offer) ? '<p>股权均为税前估值，不计入现金。</p>' : ''}`,
    `<button class="btn" data-act="detail-help">计算说明</button><button class="btn brand-btn" data-act="edit" data-index="${index}">编辑 Offer</button>`,
  )
}

function help(back = false) {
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
    <h3>数据保存在本机</h3><p>示例与个人方案独立保存。清除浏览器数据会丢失本地记录，请避免在公用电脑上填写真实信息。正式站与 GitHub Pages 旧站加载 Umami 访问统计。导出文件包含薪酬和备注，请妥善保管。</p>`,
    back ? '<button id="help-back" class="btn" data-act="close">返回明细</button>' : '',
  )
}

function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function exportFile() {
  const filename = `Offer对比-${page === 'compare' ? '第' + data.year + '年' : '五年'}-${scenarios[data.scenario]}.csv`
  downloadFile(
    new Blob([csv(ranked(), page === 'forecast', data.scenario)], { type: 'text/csv;charset=utf-8' }),
    filename,
  )
  notify('已开始下载' + filename)
}

function transfer() {
  const source = location.hostname === 'holynova.github.io'
  const count = data.mine.length
  panel(
    '备份与迁移',
    `
    <p>可在不同浏览器或站点间迁移「我的方案」。仅包含已保存的 Offer，示例、草稿和评分偏好留在原浏览器。</p>
    <p>文件含薪资与备注，未经加密，请妥善保管。导入在本机完成，会跳过重复项并保留已有方案。</p>
    ${source ? '<p>下载备份后，在<a href="https://offer-compare.xiaosang.cc/" target="_blank" rel="noreferrer">新站</a>的「备份与迁移」中导入。</p>' : '<p>原来用过 GitHub Pages？到<a href="https://holynova.github.io/offer_compare/" target="_blank" rel="noreferrer">旧站</a>点击「我的方案」或「示例数据」，选择「备份与迁移」。</p>'}
    <input type="file" hidden id="plan-file" accept=".json,application/json">
    <p id="transfer-info" role="status"></p>`,
    `${count ? `<button class="btn" data-act="backup">备份 ${count} 份方案</button>` : ''}<button class="btn brand-btn" data-act="import">导入备份</button>`,
  )
  const file = $('plan-file')
  const info = $('transfer-info')
  file.onchange = async () => {
    const input = file.files[0]
    if (!input) return
    file.value = ''
    try {
      if (input.size > 128 * 1024) throw new Error('size')
      const text = await input.text()
      if (!file.isConnected || !dialog.open) return
      sync()
      const additions = readPlans(text, data.mine)
      if (!valid({ ...data, mine: additions }) || !additions.every(validInput)) throw new Error('offer')
      if (!additions.length) {
        info.textContent = '备份里的方案已经存在，无需重复导入。'
        return
      }
      if (additions.length + data.mine.length > 6) {
        info.textContent = `已有 ${data.mine.length} 份，另有 ${additions.length} 份待导入，合计超过 6 份。原方案已保留。`
        return
      }
      remember(data, 'mine', '导入')
      data.mine.push(...additions.map((o) => ({ ...o, id: newId() })))
      data.demo = false
      dialog.close()
      dialog.replaceChildren()
      save(`已导入 ${additions.length} 份方案`, true)
    } catch {
      info.textContent = '无法读取，请选用 OfferLens 导出的 JSON 备份文件。'
    }
  }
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
  if (!btn.isConnected) return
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
    case 'transfer':
      transfer()
      break
    case 'backup':
      downloadFile(
        new Blob([exportPlans(data.mine)], { type: 'application/json' }),
        'OfferLens-我的方案.json',
      )
      $('transfer-info').textContent = '已开始下载备份。请妥善保管文件。'
      break
    case 'import':
      $('plan-file').click()
      break
    case 'export':
      exportFile()
      break
    case 'costs': {
      edit(index)
      const field = $('f-' + key)
      field.closest('details').open = true
      field.focus()
      field.scrollIntoView({ block: 'center' })
      break
    }
    case 'shock':
    case 'tab':
      tab = act === 'shock' ? 'equity' : key
      render()
      if (act === 'shock') document.querySelector('.details').scrollIntoView({ block: 'start' })
      break
    case 'metric':
      metric = key
      render()
      break
    case 'scenario':
      data.scenario = key
      save()
      notify(
        {
          floor: '保底不计浮动年终奖和股权',
          base: '预期按填写的奖金和股权条件计算',
          high: '乐观按奖金 1.5 倍、股价 1.3 倍和期权全部兑现计算',
        }[key],
      )
      break
    case 'demo':
    case 'mine':
      data.demo = act === 'demo'
      save()
      break
    case 'add':
      edit(null)
      break
    case 'detail-help':
      help(true)
      break
    case 'resume':
    case 'discard': {
      if (act === 'discard' && key !== 'confirm') {
        btn.dataset.key = 'confirm'
        btn.textContent = '确认放弃'
        break
      }
      const { original, field, id, duplicate } = editState
      if (act === 'discard') setDraft(id, null)
      const source = original ? data[field].findIndex((o) => o.id === original.id) : null
      if (source === -1 || (original && field !== space())) {
        dialog.close()
        return notify('原方案已移除或切换')
      }
      edit(source, duplicate)
      break
    }
    case 'undo':
    case 'redo': {
      const redo = act === 'redo'
      const label = replay(data, redo)
      if (label) {
        save()
        if (storage)
          notify((redo ? '已重做' : '已撤销') + label, redo ? 'undo' : 'redo', redo ? '撤销' : '重做')
      }
      break
    }
    case 'breakdown':
      breakdown(index)
      break
    case 'edit':
      if (dialog.open) {
        const source = offers().findIndex((o) => o.id === detailId)
        if (source === -1) return dialog.close()
        edit(source)
      } else edit(index)
      break
    case 'duplicate':
      edit(index, true)
      break
    case 'delete':
    case 'reset':
      editState = { field: space(), original: offers()[index], index }
      panel(
        act === 'reset' ? '重置示例数据？' : '删除这份 Offer？',
        act === 'reset'
          ? '<p>将恢复三份初始示例，保留「我的方案」中的全部数据。</p>'
          : `<p>将从当前方案中移除「${esc(offerLabel(ranked(), index))}」。删除后可在本页撤销。</p>`,
        `<button class="btn" data-act="close">取消</button><button class="btn red" data-act="confirm" data-index="${index}" data-key="${act}">${act === 'reset' ? '重置示例' : '确认删除'}</button>`,
      )
      break
    case 'confirm':
      sync()
      if (key === 'reset') {
        remember(data, 'samples', '重置示例')
        data.samples = freshSamples()
        data.demo = true
      } else {
        if (offers()[index] !== editState.original) {
          dialog.close()
          notify('原方案已发生变化，请重新确认')
          return
        }
        remember(data, space(), '删除')
        offers().splice(index, 1)
      }
      dialog.close()
      save(key === 'reset' ? '已重置示例' : '已删除', true)
      break
    case 'close':
      closePanel()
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
  if (event.key === 'Escape') {
    const trigger = document.querySelector('[aria-expanded=true]')
    hideMenus()
    trigger?.focus()
  }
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
dialog.addEventListener('cancel', (event) => {
  event.preventDefault()
  closePanel()
})

dialog.addEventListener('change', (event) => {
  if (event.target.name === 'monthly') {
    commitSalary($('editor'))
    refreshEstimate($('editor'))
    setDraft(editState.id, $('editor'))
  }
})
dialog.addEventListener('input', (event) => {
  const form = $('editor')
  if (form) {
    const el = form.elements
    if (event.target.name === 'currency' || event.target.name === 'fx') {
      const rates = JSON.parse(form.dataset.rates)
      if (event.target.name === 'currency') el.fx.value = rates[el.currency.value] ?? ''
      else rates[el.currency.value] = el.fx.value
      form.dataset.rates = JSON.stringify(rates)
    }
    refreshEstimate(form)
    setDraft(editState.id, form)
  } else if ($('prefs')) updatePrefs()
})

dialog.addEventListener('submit', (event) => {
  event.preventDefault()
  sync()
  let label
  if ($('editor')) {
    const form = $('editor')
    commitSalary(form)
    const result = readOffer(form, true)
    if (!result) return
    const { field, id, original, duplicate, first } = editState
    const list = data[field]
    const editing = editState.asNew ? null : list.findIndex((item) => item.id === original.id)
    if (editing != null && (editing < 0 || JSON.stringify(list[editing]) !== editState.version)) {
      editState.asNew = true
      $('estimate').textContent = '原方案已在别处变更，再次保存将新增一份'
      form.querySelector('[type=submit]').textContent = '保存为新 Offer'
      return
    }
    result.id = editing == null ? newId() : original.id
    if (editing == null && list.length >= 6) {
      $('estimate').textContent = '方案已满 6 份。草稿已保留，请先移除一份。'
      return
    }
    label = duplicate ? '复制' : editing == null ? '添加' : '编辑'
    remember(data, field, label)
    if (editing == null) list.push(result)
    else list[editing] = result
    data.demo = field === 'samples'
    if (first) {
      data.year = 1
      data.scenario = 'base'
      tab = 'income'
      metric = 'gross'
    }
    setDraft(id, null)
  } else {
    const weights = readWeights()
    if (!weights.some(Boolean)) return
    remember(data, 'weights', '调整偏好')
    data.weights = weights
    label = '调整偏好'
  }
  dialog.close()
  dialog.replaceChildren()
  save('已' + label, true)
})

render()

if (backup !== null) notify('无法读取旧方案，保存前会先备份原始数据')
else if (!storage) notify('无法读取本地存储，离开前请导出对比')
