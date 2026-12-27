import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseSalary } from '../salary.js'
import { remember, replay, lastChange, clearHistory } from '../changes.js'

test('粘贴招聘常见格式，只有明确写出薪数才改动已有结构', () => {
  for (const value of ['￥30,000', '３００００元', '3万', '30k', '3W', '30K', '30000.00']) {
    assert.deepEqual(parseSalary(value), { monthly: 30000 })
  }
  assert.deepEqual(parseSalary('3.25万 × 12薪 + 2.5个月'), { monthly: 32500, months: 12, bonus: 2.5 })
  assert.deepEqual(parseSalary('25k*14'), { monthly: 25000, months: 14, bonus: 0 })
  assert.deepEqual(parseSalary('35,000 x 13 + 2'), { monthly: 35000, months: 13, bonus: 2 })
})
test('不猜测年包、区间、残缺数字及错误的薪数', () => {
  for (const value of [
    '3,00',
    '30k-40k',
    '20万/年',
    '-100',
    '0',
    '1e5',
    '20k*0',
    '30k*12+',
    '2.345',
    '20k×37',
    '30k×12+61',
    '3 万元/年',
  ]) {
    assert.equal(parseSalary(value), null, value)
  }
})
test('连续撤销与重做只影响相关列表，发生新修改后旧重做失效', () => {
  const data = { mine: [], samples: ['A'], year: 1, demo: true }
  remember(data, 'mine', '添加')
  data.mine.push('B')
  remember(data, 'mine', '删除')
  data.mine.pop()
  data.year = 5
  replay(data, false)
  assert.deepEqual(data, { mine: ['B'], samples: ['A'], year: 5, demo: false })
  replay(data, false)
  assert.deepEqual(data.mine, [])
  replay(data, true)
  assert.deepEqual(data.mine, ['B'])
  remember(data, 'mine', '编辑')
  assert.equal(lastChange(true), undefined)
  clearHistory()
})
