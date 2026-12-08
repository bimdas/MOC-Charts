import { utils, type OverlayCreateFiguresCallback } from 'klinecharts'

const horizontalLines = new Set(['horizontalStraightLine', 'horizontalRayLine', 'horizontalSegment'])

export function isHorizontalLine(name: string) {
  return horizontalLines.has(name)
}

function badgeColors(lineColor: string) {
  const hex = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(lineColor)?.[1]
  if (!hex) return { backgroundColor: lineColor, color: '#fff' }

  const rgb = hex.length <= 4 ? Array.from(hex.slice(0, 3), digit => digit.repeat(2)).join('') : hex.slice(0, 6)
  const [red, green, blue] = [0, 2, 4].map(offset => {
    const channel = parseInt(rgb.slice(offset, offset + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722
  return { backgroundColor: `#${rgb}`, color: luminance >= 0.179 ? '#000' : '#fff' }
}

export const createLinePriceBadge: OverlayCreateFiguresCallback<unknown> = ({ chart, overlay, coordinates, bounding, yAxis }) => {
  const value = overlay.points[0]?.value
  const y = coordinates[0]?.y
  if (overlay.currentStep !== -1 || typeof value !== 'number' || !Number.isFinite(value) ||
      !Number.isFinite(y) || y < 0 || y > bounding.height) return []

  const { overlay: styles, yAxis: { tickText } } = chart.getStyles()
  const precision = yAxis?.isInCandle() === false
    ? chart.getIndicators({ paneId: overlay.paneId }).reduce((precision, indicator) => Math.max(precision, indicator.precision), 0)
    : chart.getSymbol()?.pricePrecision ?? 2
  const text = chart.getDecimalFold().format(chart.getThousandsSeparator().format(utils.formatPrecision(value, precision)))
  const fromZero = yAxis?.isFromZero() ?? true
  return {
    type: 'text',
    attrs: { x: fromZero ? 0 : bounding.width, y, text, align: fromZero ? 'left' : 'right', baseline: 'middle' },
    styles: {
      ...badgeColors(overlay.styles?.line?.color ?? styles.line.color),
      style: 'fill', size: tickText.size, family: tickText.family, weight: tickText.weight,
      paddingLeft: 5, paddingRight: 5, paddingTop: 3, paddingBottom: 3, borderRadius: 3
    },
    ignoreEvent: true
  }
}
