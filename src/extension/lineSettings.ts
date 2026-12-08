import type { OverlayCreate } from 'klinecharts'

export interface TrendLineExtendData {
  color?: string
  size?: number
  style?: 'solid' | 'dashed' | 'dotted'
  extendLeft?: boolean
  extendRight?: boolean
}

export const defaultTrendLineExtendData: TrendLineExtendData = {
  color: '#2962FF',
  size: 2,
  style: 'solid',
  extendLeft: false,
  extendRight: false
}

const editableLines = new Set([
  'segment', 'rayLine', 'straightLine', 'horizontalStraightLine', 'horizontalRayLine', 'horizontalSegment',
  'verticalStraightLine', 'verticalRayLine', 'verticalSegment', 'arrow', 'priceLine',
  'priceChannelLine', 'parallelStraightLine'
])

export function isEditableLine(name: string): boolean {
  return editableLines.has(name)
}

function lineSettingsKey(name: string): string {
  return name === 'segment' ? 'klinecharts_trend_line_last_settings' : `klinecharts_line_last_settings_${name}`
}

export function getLastLineSettings(name: string): TrendLineExtendData | undefined {
  if (!isEditableLine(name)) return undefined
  try {
    const saved = localStorage.getItem(lineSettingsKey(name))
    const settings = saved ? JSON.parse(saved) : null
    if (settings && typeof settings === 'object' && !Array.isArray(settings)) return settings
  } catch (e) { }
  if (name === 'segment') return { ...defaultTrendLineExtendData }
}

export function saveLastLineSettings(name: string, settings: TrendLineExtendData): void {
  try {
    localStorage.setItem(lineSettingsKey(name), JSON.stringify(settings))
  } catch (e) { }
}

export function getLineStyles({ color, size, style }: TrendLineExtendData) {
  return {
    line: {
      color,
      size,
      style: style === 'dotted' ? 'dashed' : style,
      dashedValue: style === 'dotted' ? [2, 2] : [6, 4]
    },
    point: {
      borderColor: color,
      activeBorderColor: color
    }
  } satisfies NonNullable<OverlayCreate['styles']>
}
