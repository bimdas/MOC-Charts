// BTC + ETH. Minutes -> [pivot bars, Auto net bps, fixed 3 net bps].
// 2026 results are for display only. See history/pivot_rank.py.
export const pivotStudy: Record<number, [number, number, number]> = {
  "1": [
    4,
    -10.88,
    -11.89
  ],
  "5": [
    2,
    -10.85,
    -9.68
  ],
  "15": [
    7,
    -16.08,
    -8.93
  ],
  "30": [
    5,
    -13.44,
    -12.56
  ],
  "60": [
    2,
    -16.95,
    -11.77
  ],
  "120": [
    4,
    -12.16,
    -11.48
  ],
  "240": [
    4,
    -23.57,
    -13.03
  ]
}
export function pivotRadius (minutes: number, manual: number, auto: boolean): number {
  return (auto && pivotStudy[minutes]?.[0]) || manual
}
