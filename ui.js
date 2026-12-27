export const esc = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c],
  )

export const icon = (id, size = 17) =>
  `<svg class="icon" width="${size}" height="${size}" aria-hidden="true"><use href="./assets/icons.svg#${id}"></use></svg>`

const format = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 })
export const number = (n) => format.format(n)
export const yuan = (n) => (n < 0 ? '−¥' : '¥') + number(Math.abs(n))
export const wan = (n) => (n / 10000).toFixed(2)
export const palette = ['#4266f5', '#0abb95', '#ff9149', '#9851d9', '#e0507a', '#0987ba']
const marks = new Map([
  ['字节跳动', 'bytedance'],
  ['阿里巴巴', 'alibaba'],
  ['腾讯', 'tencent'],
])

export function logo(o, index) {
  const mark = marks.get(o.company)
  return mark
    ? `<img class="logo" src="./assets/${mark}.svg" alt="">`
    : `<span class="logo initial" style="--tone:${palette[index]}">${esc(Array.from(o.company)[0])}</span>`
}

export function control(action, symbol, title, extra = '') {
  return `<button type="button" class="icon-btn" data-act="${action}" ${extra} aria-label="${esc(title)}" title="${esc(title)}">${icon(symbol)}</button>`
}

export function segment(action, choices, active, label) {
  return `<div class="seg" role="group" aria-label="${label}">${Object.entries(choices)
    .map(
      ([key, text]) =>
        `<button type="button" aria-pressed="${key === String(active)}" data-act="${action}" data-key="${key}">${text}</button>`,
    )
    .join('')}</div>`
}

export function offerLabel(rows, index) {
  const o = rows[index].offer
  return rows.some((r, i) => i !== index && r.offer.company === o.company)
    ? o.company + ' ' + (index + 1)
    : o.company
}
