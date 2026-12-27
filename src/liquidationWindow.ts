export const liquidationWindows = [
  { days: 0.5, label: '12 hours' }, { days: 1, label: '24 hours' },
  { days: 2, label: '48 hours' }, { days: 3, label: '3 days' },
  { days: 7, label: '1 week' }, { days: 14, label: '2 weeks' },
  { days: 30, label: '1 month' }, { days: 90, label: '3 months' },
  { days: 180, label: '6 months' }, { days: 365, label: '1 year' },
  { days: 730, label: '2 years' }
]

export function windowDays(value: unknown) {
  const days = Number(value)
  return days === 0.5 || (Number.isInteger(days) && days >= 1 && days <= 730) ? days : 90
}

const key = 'moc_liquidation_window_days'
export function readWindowDays() {
  try { return windowDays(localStorage.getItem(key)) } catch { return 90 }
}
export function saveWindowDays(days: number) {
  try { localStorage.setItem(key, String(days)) } catch { /* Session only. */ }
}
