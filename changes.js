// 只回退一次操作所修改的列表或偏好，不回退之后切换的年份、情景与页面。
const past = []
const future = []
export function remember(data, field, label) {
  past.push({ field, label, value: structuredClone(data[field]) })
  if (past.length > 30) past.shift()
  future.length = 0
}
export function clearHistory() {
  past.length = 0
  future.length = 0
}
export const lastChange = (redo) => (redo ? future : past).at(-1)
export function replay(data, redo) {
  const [from, to] = redo ? [future, past] : [past, future]
  const change = from.pop()
  if (!change) return
  const { field, label, value } = change
  to.push({ field, label, value: data[field] })
  data[field] = value
  if (field !== 'weights') data.demo = field === 'samples'
  return label
}
