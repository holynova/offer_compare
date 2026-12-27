// 只识别含义明确的月薪格式。裸数字始终按元，固定薪和浮动奖金分开。
export function parseSalary(input) {
  const text = input.normalize('NFKC').trim().toLowerCase()
  const match = text.match(
    /^[¥￥]?\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*([kw万]?)元?(?:\s*[x*×]\s*(\d+(?:\.\d+)?)薪?(?:\s*\+\s*(\d+(?:\.\d+)?)(?:个月|薪)?)?)?$/,
  )
  if (!match) return null
  const [, amount, unit, fixed, floating] = match
  const money = Number(amount.replaceAll(',', '')) * ({ k: 1000, w: 10000, 万: 10000 }[unit] || 1)
  const monthly = Math.round(money * 100) / 100
  if (monthly < 1 || monthly > 1e7 || Math.abs(money - monthly) > 1e-7) return null
  if (!fixed) return { monthly }
  const months = Number(fixed)
  const bonus = Number(floating || 0)
  if (months < 1 || months > 36 || bonus > 60 || [months, bonus].some((n) => Number(n.toFixed(2)) !== n))
    return null
  return { monthly, months, bonus }
}
