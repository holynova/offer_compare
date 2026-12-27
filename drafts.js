// 未提交的表单只存在当前标签页。连同切换后暂时隐藏的字段一起保留。
const key = 'offer-lens-v2-drafts'
let drafts = []
try {
  const saved = JSON.parse(sessionStorage.getItem(key))
  if (Array.isArray(saved))
    drafts = saved.filter(
      (item) => typeof item?.id === 'string' && Array.isArray(item.sections) && item.fields,
    )
} catch {
  /* 禁用存储时仍可在本页继续编辑。 */
}

export const getDraft = (id) => drafts.find((item) => item.id === id)
export function setDraft(id, form) {
  drafts = drafts.filter((item) => item.id !== id)
  if (form) {
    const fields = {}
    for (const el of form.elements) {
      if (el.name) fields[el.name] = el.type === 'checkbox' ? el.checked : el.value
    }
    drafts.unshift({
      id,
      version: form.dataset.version,
      fields,
      sections: Array.from(form.querySelectorAll('details'), (el) => el.open),
      rates: form.dataset.rates,
    })
  }
  try {
    if (drafts.length) sessionStorage.setItem(key, JSON.stringify(drafts))
    else sessionStorage.removeItem(key)
  } catch {
    /* 内存中的草稿仍有效。 */
  }
}

export function restoreDraft(id, form) {
  const draft = getDraft(id)
  if (!draft) return
  for (const el of form.elements) {
    if (!el.name || !Object.hasOwn(draft.fields, el.name)) continue
    if (el.type === 'checkbox') el.checked = draft.fields[el.name]
    else el.value = draft.fields[el.name]
  }
  form.querySelectorAll('details').forEach((el, i) => (el.open = !!draft.sections[i]))
  if (draft.rates) form.dataset.rates = draft.rates
  form.querySelector('#restored').hidden = false
}
