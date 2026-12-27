import { blankOffer } from './finance.js'

const keys = Object.keys(blankOffer)
const record = (o) => Object.fromEntries(keys.map((k) => [k, o[k]]))

export function exportPlans(offers) {
  return JSON.stringify({ format: 'OfferLens-1', offers: offers.map(record) })
}

export function readPlans(text, existing) {
  const data = JSON.parse(text)
  if (
    data?.format !== 'OfferLens-1' ||
    !Array.isArray(data.offers) ||
    !data.offers.length ||
    data.offers.length > 6
  )
    throw new Error('format')
  const seen = existing.map((o) => JSON.stringify(record(o)))
  return data.offers.map(record).filter((o) => {
    const index = seen.indexOf(JSON.stringify(o))
    if (index === -1) return true
    seen.splice(index, 1)
    return false
  })
}
