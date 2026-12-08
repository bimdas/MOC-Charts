import { utils, type Overlay, type OverlayFigure, type OverlayTemplate, type Point } from 'klinecharts'

export const positionTools = [
  { name: 'longPosition', label: 'Long Position', direction: 1 },
  { name: 'shortPosition', label: 'Short Position', direction: -1 }
] as const

const entryColor = '#454f66'
const targetColor = '#14796c'
const stopColor = '#a44152'
const profitFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4, signDisplay: 'exceptZero' })
const quantityFormat = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 8 })

export function positionTool(name: string) {
  return positionTools.find(tool => tool.name === name)
}

export function validPosition(direction: number, entry: number, target: number, stop: number) {
  return [entry, target, stop].every(value => Number.isFinite(value) && value > 0) &&
    (target - entry) * direction > 0 && (entry - stop) * direction > 0
}

type PositionPoint = Partial<Point>

function prices(points: PositionPoint[]) {
  return [points[0]?.value ?? 0, points[2]?.value ?? 0, points[3]?.value ?? 0] as const
}

export function positionQuantity(overlay: Overlay) {
  const quantity = (overlay.extendData as { quantity?: number } | null)?.quantity
  return typeof quantity === 'number' && Number.isFinite(quantity) && quantity > 0 ? quantity : undefined
}

function positionLabel(x: number, y: number, text: string, backgroundColor: string): OverlayFigure {
  return {
    type: 'text',
    attrs: { x, y, text, align: 'center', baseline: 'middle' },
    styles: {
      style: 'fill', color: '#f4f6fc', backgroundColor, borderRadius: 5,
      size: 11, weight: '600', paddingLeft: 8, paddingRight: 8, paddingTop: 4, paddingBottom: 4
    }
  }
}

function createPositionOverlay({ name, direction }: typeof positionTools[number]): OverlayTemplate {
  const lastValidPoints = new WeakMap<Overlay, PositionPoint[]>()
  return {
    name,
    totalStep: 2,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: false,
    needDefaultYAxisFigure: false,
    onDrawing: ({ chart, overlay }) => {
      const entry = overlay.points[0]
      const value = entry?.value ?? 0
      if (overlay.paneId !== 'candle_pane' || !(value > 0) || !Number.isFinite(value) || !chart.getDataList().length) {
        overlay.points = []
        return
      }

      const pane = { paneId: overlay.paneId }
      const pixels = chart.convertToPixel([entry], pane)
      if (!Array.isArray(pixels) || !pixels[0]) return
      const { x = 0, y = 0 } = pixels[0]
      const width = chart.getDom(overlay.paneId, 'main')?.clientWidth ?? 0
      const span = Math.max(128, chart.getBarSpace().bar * 3)
      const defaults = chart.convertFromPixel([
        { x: x + (x + span <= width || x < span ? span : -span) }, { y: y + direction * 40 }
      ], pane)
      if (!Array.isArray(defaults) || defaults.length < 2) return
      const [end, riskPoint] = defaults
      const precision = chart.getSymbol()?.pricePrecision ?? 2
      const priceStep = Math.min(10 ** -precision, value / 4)
      const distance = Math.abs(value - (riskPoint.value ?? value * 0.99))
      const risk = Math.max(priceStep, Math.min(distance, value / 4))
      const target = value + direction * risk * 2
      const stop = value - direction * risk

      // Points are entry, time handle, target and stop. The last two share the entry time.
      overlay.points = [entry, { ...end, value }, { ...entry, value: target }, { ...entry, value: stop }]
    },
    performEventPressedMove: ({ points, performPointIndex }) => {
      const [entry, end, target, stop] = points
      if (!entry || !end || !target || !stop) return
      if (performPointIndex <= 1) end.value = entry.value
      for (const point of [target, stop]) {
        point.timestamp = entry.timestamp
        point.dataIndex = entry.dataIndex
      }
    },
    onPressedMoveStart: ({ overlay }) => {
      lastValidPoints.set(overlay, overlay.points.map(point => ({ ...point })))
    },
    onPressedMoving: ({ overlay }) => {
      if (validPosition(direction, ...prices(overlay.points))) {
        lastValidPoints.set(overlay, overlay.points.map(point => ({ ...point })))
      } else {
        const previous = lastValidPoints.get(overlay)
        if (previous) overlay.points = previous.map(point => ({ ...point }))
      }
    },
    createPointFigures: ({ chart, overlay, coordinates, bounding }) => {
      const [entry, end, target, stop] = coordinates
      const [entryPrice, targetPrice, stopPrice] = prices(overlay.points)
      if (!stop || !validPosition(direction, entryPrice, targetPrice, stopPrice)) return []
      const left = Math.min(entry.x, end.x)
      const right = Math.max(entry.x, end.x)
      if (right < 0 || left > bounding.width) return []

      const figures: OverlayFigure[] = []
      const levels = [
        { point: target, label: 'Target', distance: Math.abs(targetPrice - entryPrice), color: targetColor, fill: 'rgba(16,185,129,0.16)' },
        { point: stop, label: 'Stop', distance: Math.abs(stopPrice - entryPrice), color: stopColor, fill: 'rgba(244,91,105,0.16)' }
      ]
      const symbol = chart.getSymbol() as (ReturnType<typeof chart.getSymbol> & { priceCurrency?: string })
      const currency = symbol?.priceCurrency ? ` ${symbol.priceCurrency}` : ''
      const precision = symbol?.pricePrecision ?? 2
      const quantity = positionQuantity(overlay)
      const center = (Math.max(0, left) + Math.min(bounding.width, right)) / 2
      for (const { point, fill } of levels) {
        figures.push({
          type: 'rect',
          attrs: { x: left, y: Math.min(entry.y, point.y), width: Math.max(1, right - left), height: Math.abs(point.y - entry.y) },
          styles: { style: 'fill', color: fill }
        })
      }
      figures.push({
        type: 'line',
        attrs: { coordinates: [{ x: left, y: entry.y }, { x: right, y: entry.y }] },
        styles: { style: 'solid', color: '#9caac0', size: 1 }
      })

      const rewardRisk = levels[0].distance / levels[1].distance
      const side = direction === 1 ? 'LONG' : 'SHORT'
      const candles = chart.getDataList()
      const close = candles[candles.length - 1]?.close
      const change = close === undefined ? undefined : (close - entryPrice) * direction
      const pnl = quantity && change !== undefined ? `  ·  Est. P&L ${profitFormat.format(change * quantity)}${currency}` : ''
      const entryText = `${side}  ·  ${rewardRisk.toFixed(2)} R${pnl}`
      figures.push(positionLabel(labelX(center, entryText, bounding.width), entry.y, entryText, entryColor))
      for (const { point, label, distance, color } of levels) {
        const sign = label === 'Target' ? 1 : -1
        const amount = quantity ? `  ·  ${profitFormat.format(distance * quantity * sign)}${currency}` : ''
        const text = `${label}  ${quantityFormat.format(Number(distance.toFixed(precision)) || distance)}  (${(distance / entryPrice * 100).toFixed(2)}%)${amount}`
        const outward = point.y < entry.y ? -1 : 1
        figures.push(positionLabel(labelX(center, text, bounding.width), point.y + outward * 15, text, color))
      }
      return figures
    },
    createYAxisFigures: ({ chart, overlay, coordinates, bounding, yAxis }) => {
      if (!validPosition(direction, ...prices(overlay.points))) return []
      const left = yAxis?.isFromZero() ?? true
      const tickText = chart.getStyles().yAxis.tickText
      const precision = chart.getSymbol()?.pricePrecision ?? 2
      const figures: OverlayFigure[] = []
      for (const [index, color] of [[2, targetColor], [3, stopColor], [0, entryColor]] as const) {
        const y = coordinates[index]?.y
        if (!Number.isFinite(y) || y < 0 || y > bounding.height) continue
        const value = overlay.points[index].value ?? 0
        const text = chart.getDecimalFold().format(chart.getThousandsSeparator().format(utils.formatPrecision(value, precision)))
        const label = positionLabel(left ? 0 : bounding.width, y, text, color)
        figures.push({
          ...label,
          attrs: { x: left ? 0 : bounding.width, y, text, align: left ? 'left' : 'right', baseline: 'middle' },
          styles: { ...(label.styles as object), size: tickText.size, family: tickText.family, paddingLeft: 4, paddingRight: 4, paddingTop: 3, paddingBottom: 3 },
          ignoreEvent: true
        })
      }
      return figures
    }
  }
}

function labelX(center: number, text: string, width: number) {
  const half = Math.min(width / 2, (utils.calcTextWidth(text, 11, '600') + 16) / 2)
  return Math.max(half, Math.min(width - half, center))
}

export default positionTools.map(createPositionOverlay)
