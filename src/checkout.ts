export interface GiftRule {
  name: string
  unit: string
  threshold: number
  note: string
}

// Both the threshold and total are whole units of the concert's original currency.
export function giftProgress(total: number, rule?: GiftRule) {
  if (!rule || !Number.isSafeInteger(rule.threshold) || rule.threshold <= 0) return
  const earned = Math.floor(total / rule.threshold)
  const progress = total % rule.threshold
  return { ...rule, earned, progress, remaining: rule.threshold - progress }
}
