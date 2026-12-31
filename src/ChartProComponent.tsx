/**
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at

 * http://www.apache.org/licenses/LICENSE-2.0

 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { createSignal, createEffect, createMemo, onMount, Show, onCleanup, startTransition, Component } from 'solid-js'

import {
  init, dispose, utils, Nullable, Chart, Overlay, OverlayCreate, OverlayEvent, Styles,
  PaneOptions, Indicator, IndicatorTooltipData, TooltipFeatureStyle, DataLoader, PeriodType,
  SymbolInfo as CoreSymbolInfo, Period as CorePeriod
} from 'klinecharts'

import lodashSet from 'lodash/set'
import lodashClone from 'lodash/cloneDeep'
import { readWindowDays, saveWindowDays, windowDays } from './liquidationWindow'

import { SelectDataSourceItem, Loading } from './component'

import {
  PeriodBar, DrawingBar, IndicatorModal, TimezoneModal, SettingModal,
  ScreenshotModal, IndicatorSettingModal, SymbolSearchModal, OverlaySettingModal
} from './widget'

import { getLastFibSettings, canEditDrawingSettings } from './widget/overlay-setting-modal'
import PositionSettings from './widget/overlay-setting-modal/position'
import { positionTool, validPosition } from './extension/position'
import { getLastLineSettings, getLineStyles, isEditableLine } from './extension/lineSettings'
import { createLinePriceBadge, isHorizontalLine } from './extension/linePriceBadge'
import { DRAWING_GROUP_ID } from './widget/drawing-bar'

import { translateTimezone } from './widget/timezone-modal/data'

import { SymbolInfo, Period, ChartProOptions, ChartPro, DrawingHistoryControls } from './types'

const drawingHandleSizes = { radius: 3, borderSize: 1.5, activeRadius: 4, activeBorderSize: 1.5 }
const supportsDrawingVisibility = (name: string) => isEditableLine(name) || name.startsWith('fibonacci')

export interface ChartProComponentProps extends Required<Omit<ChartProOptions, 'container' | 'onDataReady' | 'onPeriodChange' | 'onIndicatorChange' | 'tradeMarkersVisible' | 'onTradeMarkersToggle' | 'onPriceAlert' | 'onTrendlineAlert' | 'onPositionTrade'>> {
  ref: (chart: ChartPro) => void
  onDataReady?: () => void
  onPeriodChange?: (period: Period) => void
  onIndicatorChange?: (mainIndicators: string[], subIndicators: string[]) => void
  tradeMarkersVisible?: boolean
  onTradeMarkersToggle?: () => void
  onPriceAlert?: ChartProOptions['onPriceAlert']
  onTrendlineAlert?: ChartProOptions['onTrendlineAlert']
  onPositionTrade?: ChartProOptions['onPositionTrade']
}

function toCoreSymbol(symbol: SymbolInfo): CoreSymbolInfo {
  return {
    ...symbol,
    ticker: symbol.ticker,
    pricePrecision: symbol.pricePrecision ?? 2,
    volumePrecision: symbol.volumePrecision ?? 0
  }
}

function toCorePeriod(period: Period): CorePeriod {
  return {
    span: period.multiplier,
    type: period.timespan as PeriodType
  }
}

function fromCorePeriod(period: CorePeriod, periods: Period[]): Period {
  return periods.find(item => item.multiplier === period.span && item.timespan === period.type) ?? {
    multiplier: period.span,
    timespan: period.type,
    text: `${period.span}${period.type}`
  }
}

const liquidationScaleKey = 'moc_liquidation_scale'

function createIndicator(widget: Nullable<Chart>, indicatorName: string, isStack?: boolean, paneOptions?: Partial<PaneOptions>, period?: Period): Nullable<string> {
  if (!widget) return null

  const id = widget.createIndicator({
    name: indicatorName,
    paneId: paneOptions?.id,
    ...(indicatorName === 'GUPPY' && period ? { extendData: toCorePeriod(period) } : {})
  }, isStack)
  if (!id) return null

  const [indicator] = widget.getIndicators({ id })
  if (!indicator) return null

  const createTooltipDataSource = indicator.createTooltipDataSource
  let scaleParams: Array<number | string> | undefined
  if (indicatorName === 'MOC_SIGNALS') {
    try {
      const saved = JSON.parse(localStorage.getItem('moc.signals.v1') ?? 'null')
      if (Array.isArray(saved) && saved.length === 4 && saved.every(v => v === 0 || v === 1)) scaleParams = saved
    } catch { /* Use defaults */ }
  }
  if (indicatorName === 'RSI_DIV') {
    try {
      const saved = JSON.parse(localStorage.getItem('moc.rsi.div.v1') ?? 'null')
      if (Array.isArray(saved) && saved.length >= 10 && saved.length < indicator.calcParams.length) saved.push(...indicator.calcParams.slice(saved.length))
      if (Array.isArray(saved) && saved.length === indicator.calcParams.length && saved.every(Number.isFinite)) scaleParams = saved
    } catch { /* Use defaults */ }
  }
  if (indicatorName === 'CVD') {
    try {
      const saved = JSON.parse(localStorage.getItem('moc.cvd.v1') ?? 'null')
      if (Array.isArray(saved) && saved.length >= 10 && saved.length < indicator.calcParams.length) saved.push(...indicator.calcParams.slice(saved.length))
      if (Array.isArray(saved) && saved.length === indicator.calcParams.length &&
        ['auto', 'continuous', 'weekly', 'daily'].includes(saved[0]) && saved.slice(1).every(Number.isFinite)) scaleParams = saved
    } catch { /* Defaults when storage is unavailable */ }
  }
  if (indicatorName === 'LIQUIDATION') {
    scaleParams = indicator.calcParams.map(Number)
    scaleParams[2] = readWindowDays()
    try {
      scaleParams[4] = localStorage.getItem('moc_liquidation_sweeps') === '0' ? 0 : 1
      if (localStorage.getItem(liquidationScaleKey) === '1') {
        scaleParams[3] = 1
      }
    } catch { /* Storage may be disabled. */ }
  }
  widget.overrideIndicator({
    id,
    name: indicatorName,
    ...(scaleParams ? { calcParams: scaleParams } : {}),
    createTooltipDataSource: params => {
      const tooltip = createTooltipDataSource?.(params)
      const features = tooltip?.features ?? params.chart.getStyles().indicator.tooltip.features
      // KLineCharts keeps its generated title and legends when these fields are omitted.
      return {
        ...tooltip,
        ...(indicatorName === 'RSI_DIV' ? { calcParamsText: '(' + params.indicator.calcParams[0] + ')' } : indicatorName === 'CVD' ? { calcParamsText: '' } : {}),
        features: features.map(feature => feature.id === 'toggle-visibility'
          ? { ...feature, content: { family: 'icomoon', code: params.indicator.visible ? '\ue903' : '\ue901' } }
          : feature)
      } as IndicatorTooltipData
    }
  })

  return indicator.paneId
}

const ChartProComponent: Component<ChartProComponentProps> = props => {
  let widgetRef: HTMLDivElement | undefined = undefined
  let widget: Nullable<Chart> = null
  let handleMouseDown: (e: MouseEvent) => void
  let drawingPointer: { x: number, y: number } | undefined

  let priceUnitDom: HTMLElement

  const [theme, setTheme] = createSignal(props.theme)
  const [styles, setStyles] = createSignal(props.styles)
  const legendKey = 'moc.chart.legendHidden'
  let initiallyHidden = false
  try { initiallyHidden = localStorage.getItem(legendKey) === '1' } catch { /* Storage unavailable */ }
  const [legendHidden, setLegendHidden] = createSignal(initiallyHidden)
  const toggleLegend = () => {
    const hidden = setLegendHidden(value => !value)
    try { localStorage.setItem(legendKey, hidden ? '1' : '0') } catch { /* Session only */ }
  }
  const [locale, setLocale] = createSignal(props.locale)

  const [symbol, setSymbol] = createSignal(props.symbol)
  const [period, setPeriod] = createSignal(props.period)
  const [indicatorModalVisible, setIndicatorModalVisible] = createSignal(false)
  const [mainIndicators, setMainIndicators] = createSignal([...(props.mainIndicators!)])
  const [liquidationDays, setLiquidationDays] = createSignal(readWindowDays())
  function rememberWindow(value: unknown) {
    const days = windowDays(value)
    setLiquidationDays(days)
    saveWindowDays(days)
    return days
  }
  const [subIndicators, setSubIndicators] = createSignal({})

  const [timezoneModalVisible, setTimezoneModalVisible] = createSignal(false)
  const [timezone, setTimezone] = createSignal<SelectDataSourceItem>({ key: props.timezone, text: translateTimezone(props.timezone, props.locale) })

  const [settingModalVisible, setSettingModalVisible] = createSignal(false)
  const [widgetDefaultStyles, setWidgetDefaultStyles] = createSignal<Styles>()

  const [screenshotUrl, setScreenshotUrl] = createSignal('')

  const [drawingBarVisible, setDrawingBarVisible] = createSignal(props.drawingBarVisible ?? true)
  const [activeDrawing, setActiveDrawing] = createSignal<{ id: string, name: string }>()
  const [drawingOptions, setDrawingOptions] = createSignal<Pick<Overlay, 'mode' | 'lock' | 'visible'>>({
    mode: 'normal', lock: false, visible: true
  })

  const [tradeMarkersVisible, setTradeMarkersVisible] = createSignal(props.tradeMarkersVisible ?? true)

  createEffect(() => {
    if (props.tradeMarkersVisible !== undefined) {
      setTradeMarkersVisible(props.tradeMarkersVisible)
    }
  })

  const [selectedOverlayId, setSelectedOverlayId] = createSignal<string>('')
  let contextDrawing: Overlay | undefined
  const [drawingRevision, setDrawingRevision] = createSignal(0)
  const [drawingHistory, setDrawingHistory] = createSignal<DrawingHistoryControls>()

  const [symbolSearchModalVisible, setSymbolSearchModalVisible] = createSignal(false)

  const [loadingVisible, setLoadingVisible] = createSignal(false)

  const [indicatorSettingModalParams, setIndicatorSettingModalParams] = createSignal({
    visible: false, indicatorName: '', paneId: '', calcParams: [] as Array<any>
  })

  const [overlaySettingModalParams, setOverlaySettingModalParams] = createSignal({
    visible: false, overlay: null as Overlay | null
  })
  const positionSettingsOverlay = () => {
    const overlay = overlaySettingModalParams().overlay
    return overlay && positionTool(overlay.name) ? overlay : null
  }

  const getSelectedDrawing = () => {
    const id = selectedOverlayId()
    const overlay = id ? widget?.getOverlays({ id })[0] : undefined
    return overlay?.currentStep === -1 && overlay.name !== 'ruler' && (overlay.visible || supportsDrawingVisibility(overlay.name)) ? overlay : undefined
  }
  const selectedDrawing = createMemo(() => {
    drawingRevision()
    const overlay = getSelectedDrawing()
    if (overlay) return {
      locked: overlay.lock,
      hidden: !overlay.visible,
      canChangeVisibility: supportsDrawingVisibility(overlay.name),
      hasSettings: canEditDrawingSettings(overlay.name),
      hasPriceAlert: (!!props.onPriceAlert && horizontalDrawingPrice(overlay) !== undefined) ||
        (!!props.onTrendlineAlert && !!trendlineAlertPoints(overlay))
    }
  })
  const hiddenDrawings = createMemo(() => {
    drawingRevision()
    return widget?.getOverlays().filter(overlay => !overlay.visible && overlay.currentStep === -1 && supportsDrawingVisibility(overlay.name)) ?? []
  })

  function horizontalDrawingPrice (overlay: Overlay | undefined): number | undefined {
    const value = overlay?.points[0]?.value
    if (overlay && isHorizontalLine(overlay.name)) {
      return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined
    }
  }

  function trendlineAlertPoints (overlay: Overlay | undefined) {
    if (overlay?.paneId !== 'candle_pane' || overlay.currentStep !== -1 ||
        !['segment', 'rayLine', 'straightLine'].includes(overlay.name)) return
    const points = overlay.points.slice(0, 2).map(({ timestamp, value }) => ({ time: timestamp, price: value }))
    const [a, b] = points
    if (!a || !b || typeof a.time !== 'number' || typeof b.time !== 'number' ||
        !Number.isSafeInteger(a.time) || !Number.isSafeInteger(b.time) || a.time <= 0 || b.time <= 0 || a.time === b.time ||
        typeof a.price !== 'number' || typeof b.price !== 'number' ||
        !Number.isFinite(a.price) || !Number.isFinite(b.price) || a.price <= 0 || b.price <= 0) return
    // A backwards ray has no forward projection consistent with the drawing.
    if (overlay.name === 'rayLine' && b.time < a.time) return
    return a.time < b.time
      ? { firstTime: a.time, firstPrice: a.price, secondTime: b.time, secondPrice: b.price }
      : { firstTime: b.time, firstPrice: b.price, secondTime: a.time, secondPrice: a.price }
  }

  const addSelectedPriceAlert = () => {
    const drawing = getSelectedDrawing()
    const line = trendlineAlertPoints(drawing)
    if (line && props.onTrendlineAlert) {
      props.onTrendlineAlert(line)
      return
    }
    const price = horizontalDrawingPrice(drawing)
    if (price !== undefined) props.onPriceAlert?.(price)
  }

  const openDrawingSettings = (overlay?: Overlay) => {
    if (overlay?.currentStep === -1 && canEditDrawingSettings(overlay.name)) {
      setOverlaySettingModalParams({ visible: true, overlay })
    }
  }
  const getDefaultDrawingLineStyle = () => widget?.getStyles().overlay.line

  const toggleDrawingLock = () => {
    const overlay = getSelectedDrawing()
    if (overlay) widget?.overrideOverlay({ id: overlay.id, lock: !overlay.lock })
  }

  const toggleDrawingVisibility = () => {
    const overlay = getSelectedDrawing()
    if (overlay && supportsDrawingVisibility(overlay.name)) widget?.overrideOverlay({ id: overlay.id, visible: !overlay.visible })
  }

  const isLockedDrawing = (overlay: Overlay) => overlay.currentStep === -1 && overlay.lock

  const removeSelectedDrawing = () => {
    const overlay = getSelectedDrawing()
    if (!overlay || isLockedDrawing(overlay)) return
    widget?.removeOverlay({ id: overlay.id })
  }

  const chartDeleteKey = (event: KeyboardEvent) => {
    if (event.key !== 'Delete' || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey ||
        event.repeat || event.isComposing || event.defaultPrevented || !getSelectedDrawing()) return
    const target = event.target
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"], [role="dialog"]'))) return
    event.preventDefault()
    removeSelectedDrawing()
  }

  const trendlineAtPointer = (chart: Chart, paneId: string, x: number, y: number) => {
    return chart.getOverlays({ paneId }).reverse().find(overlay => {
      if (!overlay.visible || !trendlineAlertPoints(overlay)) return false
      const pixels = chart.convertToPixel(overlay.points, { paneId })
      if (!Array.isArray(pixels)) return false
      const [a, b] = pixels
      if (a?.x === undefined || a.y === undefined || b?.x === undefined || b.y === undefined) return false
      const dx = b.x - a.x, dy = b.y - a.y
      const lengthSquared = dx * dx + dy * dy
      if (!lengthSquared) return false
      let along = ((x - a.x) * dx + (y - a.y) * dy) / lengthSquared
      if (overlay.name === 'segment') along = Math.min(1, Math.max(0, along))
      if (overlay.name === 'rayLine') along = Math.max(0, along)
      return Math.hypot(x - (a.x + along * dx), y - (a.y + along * dy)) <= 7
    })
  }

  const openPriceContext = (event: MouseEvent) => {
    const drawing = contextDrawing
    contextDrawing = undefined
    const chart = widget
    if (!chart || chart.getOverlays().some(overlay => overlay.currentStep !== -1)) return
    const paneId = 'candle_pane'
    const plot = chart.getDom(paneId, 'main')
    if (!plot || !(event.target instanceof Node) || !plot.contains(event.target)) return
    const tool = drawing && positionTool(drawing.name)
    if (tool && props.onPositionTrade) {
      const entry = drawing?.points[0]?.value ?? 0
      const takeProfit = drawing?.points[2]?.value ?? 0
      const stopLoss = drawing?.points[3]?.value ?? 0
      if (validPosition(tool.direction, entry, takeProfit, stopLoss)) {
        event.preventDefault()
        props.onPositionTrade({ side: tool.direction === 1 ? 'Buy' : 'Sell', entry, takeProfit, stopLoss },
          { x: event.clientX, y: event.clientY })
        return
      }
    }
    const rect = plot.getBoundingClientRect()
    const x = event.clientX - rect.left, y = event.clientY - rect.top
    const line = props.onTrendlineAlert && trendlineAlertPoints(drawing ?? trendlineAtPointer(chart, paneId, x, y))
    if (line && props.onTrendlineAlert) {
      event.preventDefault()
      props.onTrendlineAlert(line, { x: event.clientX, y: event.clientY })
      return
    }
    if (!props.onPriceAlert) return
    const points = chart.convertFromPixel([{ x, y }], { paneId })
    const price = horizontalDrawingPrice(drawing) ?? (Array.isArray(points) ? points[0]?.value : points.value)
    if (typeof price === 'number' && Number.isFinite(price) && price > 0) {
      event.preventDefault()
      props.onPriceAlert(price, { x: event.clientX, y: event.clientY })
    }
  }

  const removeDrawings = (groupId: string) => {
    const chart = widget
    if (!chart) return

    const selected = selectedOverlayId()
    const overlays = chart.getOverlays(selected ? { id: selected } : { groupId })
    if (selected && overlays.length === 0) setSelectedOverlayId('')
    for (const overlay of overlays) {
      if (isLockedDrawing(overlay)) continue
      chart.removeOverlay({ id: overlay.id })
      if (selectedOverlayId() === overlay.id) setSelectedOverlayId('')
    }
  }

  const restoreOverlayEventHandlers = (overlay: string | OverlayCreate): string | OverlayCreate => {
    const options: OverlayCreate = typeof overlay === 'string' ? { name: overlay } : overlay
    const fromDrawingTools = options.groupId === DRAWING_GROUP_ID || (options.id && options.groupId === options.id)
    if (!fromDrawingTools && options.name !== 'segment' && options.name !== 'fibonacciSegment') return overlay
    const priceBadge = isHorizontalLine(options.name) || options.name === 'priceLine'
      ? { needDefaultYAxisFigure: false, createYAxisFigures: createLinePriceBadge }
      : undefined

    const chooseDrawing = (event: OverlayEvent<unknown>) => {
      if (event.overlay.currentStep === -1) setSelectedOverlayId(event.overlay.id)
    }
    let restorePointFigures: (() => void) | undefined

    return {
      ...options,
      ...priceBadge,
      styles: { ...options.styles, point: { ...options.styles?.point, ...drawingHandleSizes } },
      onDrawStart(event) {
        const drawing = event.overlay
        if (drawing.needDefaultPointFigure && drawing.drawingMode === 'step') {
          const renderFigures = drawing.createPointFigures
          drawing.needDefaultPointFigure = false
          drawing.createPointFigures = params => {
            const figures = renderFigures?.call(drawing, params) ?? []
            // The current step is the pointer preview. Only earlier points are placed.
            const placed = params.coordinates.slice(0, drawing.currentStep - 1)
            if (!placed.length) return figures

            const { color, borderColor, borderSize, radius } = {
              ...params.chart.getStyles().overlay.point, ...drawing.styles?.point
            }
            return [
              ...(Array.isArray(figures) ? figures : [figures]),
              {
                type: 'circle',
                attrs: placed.map(point => ({ ...point, r: radius })),
                styles: { style: 'stroke_fill', color, borderColor, borderSize },
                ignoreEvent: true
              }
            ]
          }
          restorePointFigures = () => {
            drawing.needDefaultPointFigure = true
            drawing.createPointFigures = renderFigures
          }
        }
        return options.onDrawStart?.call(drawing, event)
      },
      onDrawEnd(event) {
        restorePointFigures?.()
        restorePointFigures = undefined
        if (!event.overlay.visible && supportsDrawingVisibility(event.overlay.name)) {
          setDrawingRevision(revision => revision + 1)
        }
        if (positionTool(event.overlay.name) && event.overlay.points.length !== 4) {
          event.chart.removeOverlay({ id: event.overlay.id })
        }
        return options.onDrawEnd?.call(event.overlay, event)
      },
      onDoubleClick: options.onDoubleClick ?? (canEditDrawingSettings(options.name) ? event => openDrawingSettings(event.overlay) : undefined),
      onSelected: options.onSelected ?? chooseDrawing,
      onClick(event) {
        // Re-select an overlay restored with the same ID as the old selection.
        chooseDrawing(event)
        return options.onClick?.call(event.overlay, event)
      },
      onRightClick(event) {
        if (event.overlay.currentStep === -1) {
          event.preventDefault?.()
          contextDrawing = event.overlay
          return
        }
        return options.onRightClick?.call(event.overlay, event)
      },
      onDeselected: options.onDeselected ?? (event => {
        if (selectedOverlayId() === event.overlay.id) setSelectedOverlayId('')
      }),
      onRemoved(event) {
        if (selectedOverlayId() === event.overlay.id) setSelectedOverlayId('')
        if (!event.overlay.visible && supportsDrawingVisibility(event.overlay.name)) {
          queueMicrotask(() => setDrawingRevision(revision => revision + 1))
        }
        // The core chart retains removed overlays in its hit state. Clear those
        // references so a drawing restored by Undo can be selected by the same ID.
        const store = (event.chart as any).getChartStore()
        const empty = { paneId: event.overlay.paneId, overlay: null, figureType: 'none', figureIndex: -1, figure: null }
        if (store.getClickOverlayInfo().overlay === event.overlay) store.setClickOverlayInfo(empty, () => {}, () => {})
        if (store.getHoverOverlayInfo().overlay === event.overlay) store.setHoverOverlayInfo(empty, () => false, () => false)
        return options.onRemoved?.call(event.overlay, event)
      }
    }
  }

  // The chart legend and Object Tree must update the same picker and saved lists.
  function indicatorAction(id: string, action: string) {
    const indicator = widget?.getIndicators({ id })[0]
    if (!indicator || !widget) return
    const { name, paneId, visible, calcParams } = indicator
    if (action === 'toggle-visibility') {
      widget.overrideIndicator({ id, name, visible: !visible })
    } else if (action === 'setting') {
      setIndicatorSettingModalParams({ visible: true, indicatorName: name, paneId, calcParams: calcParams as any[] })
    } else if (action === 'close' && widget.removeIndicator({ id })) {
      if (paneId === 'candle_pane') {
        setMainIndicators(mainIndicators().filter(item => item !== name))
      } else {
        const remaining: Record<string, string> = { ...subIndicators() }
        delete remaining[name]
        setSubIndicators(remaining)
      }
    }
  }

  props.ref({
    indicatorAction,
    getWidget: () => widget,
    setTheme,
    getTheme: () => theme(),
    setStyles,
    getStyles: () => widget!.getStyles(),
    setLocale,
    getLocale: () => locale(),
    setTimezone: (timezone: string) => { setTimezone({ key: timezone, text: translateTimezone(props.timezone, locale()) }) },
    getTimezone: () => timezone().key,
    setSymbol,
    getSymbol: () => symbol(),
    setPeriod,
    getPeriod: () => period(),
    setTradeMarkersVisible,
    getTradeMarkersVisible: () => tradeMarkersVisible(),
    setDrawingHistory: history => { setDrawingHistory(history) }
  })

  const documentResize = () => {
    widget?.resize()
  }

  const trackDrawingPointer = (event: MouseEvent) => {
    drawingPointer = event.buttons === 0 ? { x: event.clientX, y: event.clientY } : undefined
  }

  const clearDrawingPointer = () => { drawingPointer = undefined }

  const createUserDrawing = (overlay: OverlayCreate) => {
    const { name } = overlay
    const lastLineSettings = getLastLineSettings(name)
    const extendData = name === 'fibonacciSegment' ? getLastFibSettings() : (name === 'segment' ? lastLineSettings : undefined)

    widget?.createOverlay({
      ...(extendData ? { extendData } : {}),
      ...(lastLineSettings ? { styles: getLineStyles(lastLineSettings) } : {}),
      ...overlay,
      ...(name === 'ruler' ? {
        onSelected: (event: OverlayEvent<unknown>) => { setSelectedOverlayId(event.overlay.id) },
        onDeselected: (event: OverlayEvent<unknown>) => { widget?.removeOverlay({ id: event.overlay.id }) }
      } : {})
    })
  }

  const cancelActiveDrawing = () => {
    const drawing = activeDrawing()
    if (!drawing) return false
    setActiveDrawing(undefined)
    widget?.removeOverlay({ id: drawing.id })
    return true
  }

  const selectDrawingTool = (overlay: OverlayCreate) => {
    cancelActiveDrawing()
    const clear = (event: OverlayEvent<unknown>) => {
      if (activeDrawing()?.id === event.overlay.id) setActiveDrawing(undefined)
    }
    createUserDrawing({
      ...overlay,
      onDrawStart: ({ overlay: drawing }) => { setActiveDrawing({ id: drawing.id, name: drawing.name }) },
      onDrawEnd: clear,
      onRemoved: clear
    })
    widgetRef?.focus({ preventScroll: true })
  }

  const placeShortcutDrawing = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat || event.isComposing || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.code !== 'KeyH' && event.code !== 'KeyV') return
    const chart = widget
    const pointer = drawingPointer
    if (!chart || !pointer) return
    const target = event.target
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"], [role="dialog"], dialog[open]'))) return

    const paneId = 'candle_pane'
    const plot = chart.getDom(paneId, 'main')
    if (!plot?.contains(document.elementFromPoint(pointer.x, pointer.y))) return
    // Shortcut lines arrive complete, so they leave the ruler's pending endpoint alone.
    if (chart.getOverlays().some(overlay => overlay.currentStep !== -1 && overlay.name !== 'ruler')) return

    const bounds = plot.getBoundingClientRect()
    const points = chart.convertFromPixel([{ x: pointer.x - bounds.left, y: pointer.y - bounds.top }], { paneId })
    if (!Array.isArray(points) || !Number.isFinite(points[0]?.timestamp) || !Number.isFinite(points[0]?.value)) return

    event.preventDefault()
    createUserDrawing({
      name: event.code === 'KeyH' ? 'horizontalStraightLine' : 'verticalStraightLine',
      paneId,
      groupId: DRAWING_GROUP_ID,
      points,
      ...drawingOptions()
    })
  }

  const adjustFromTo = (period: Period, toTimestamp: number, count: number) => {
    let to = toTimestamp
    let from = to
    switch (period.timespan) {
      case 'minute': {
        to = to - (to % (60 * 1000))
        from = to - count * period.multiplier * 60 * 1000
        break
      }
      case 'hour': {
        to = to - (to % (60 * 60 * 1000))
        from = to - count * period.multiplier * 60 * 60 * 1000
        break
      }
      case 'day': {
        to = to - (to % (60 * 60 * 1000))
        from = to - count * period.multiplier * 24 * 60 * 60 * 1000
        break
      }
      case 'week': {
        const date = new Date(to)
        const week = date.getDay()
        const dif = week === 0 ? 6 : week - 1
        to = to - dif * 60 * 60 * 24 * 1000
        const newDate = new Date(to)
        to = new Date(`${newDate.getFullYear()}-${newDate.getMonth() + 1}-${newDate.getDate()}`).getTime()
        from = to - count * period.multiplier * 7 * 24 * 60 * 60 * 1000
        break
      }
      case 'month': {
        const date = new Date(to)
        const year = date.getFullYear()
        const month = date.getMonth() + 1
        to = new Date(`${year}-${month}-01`).getTime()
        from = to - count * period.multiplier * 30 * 24 * 60 * 60 * 1000
        const fromDate = new Date(from)
        from = new Date(`${fromDate.getFullYear()}-${fromDate.getMonth() + 1}-01`).getTime()
        break
      }
      case 'year': {
        const date = new Date(to)
        const year = date.getFullYear()
        to = new Date(`${year}-01-01`).getTime()
        from = to - count * period.multiplier * 365 * 24 * 60 * 60 * 1000
        const fromDate = new Date(from)
        from = new Date(`${fromDate.getFullYear()}-01-01`).getTime()
        break
      }
    }
    return [from, to]
  }

  onMount(() => {
    handleMouseDown = (e: MouseEvent) => {
      if (e.button === 2) contextDrawing = undefined
      if (e.button === 0) widgetRef?.focus({ preventScroll: true })
      if (e.shiftKey && e.button === 0 && activeDrawing()?.name !== 'ruler') {
        selectDrawingTool({ name: 'ruler' })
      }
    }

    window.addEventListener('resize', documentResize)
    window.addEventListener('keydown', placeShortcutDrawing)
    window.addEventListener('blur', clearDrawingPointer)
    const ref = widgetRef as unknown as HTMLDivElement
    ref?.addEventListener('mousedown', handleMouseDown, true)
    ref?.addEventListener('mousemove', trackDrawingPointer)
    ref?.addEventListener('mouseleave', clearDrawingPointer)
    ref?.addEventListener('keydown', chartDeleteKey)
    ref?.addEventListener('contextmenu', openPriceContext)
    widget = init(widgetRef!, {
      formatter: {
        formatDate: ({ dateTimeFormat, timestamp, type }) => {
          const p = period()
          switch (p.timespan) {
            case 'minute': {
              if (type === 'xAxis') {
                return utils.formatDate(dateTimeFormat, timestamp, 'HH:mm')
              }
              return utils.formatDate(dateTimeFormat, timestamp, 'YYYY-MM-DD HH:mm')
            }
            case 'hour': {
              if (type === 'xAxis') {
                return utils.formatDate(dateTimeFormat, timestamp, 'MM-DD HH:mm')
              }
              return utils.formatDate(dateTimeFormat, timestamp, 'YYYY-MM-DD HH:mm')
            }
            case 'day':
            case 'week': return utils.formatDate(dateTimeFormat, timestamp, 'YYYY-MM-DD')
            case 'month': {
              if (type === 'xAxis') {
                return utils.formatDate(dateTimeFormat, timestamp, 'YYYY-MM')
              }
              return utils.formatDate(dateTimeFormat, timestamp, 'YYYY-MM-DD')
            }
            case 'year': {
              if (type === 'xAxis') {
                return utils.formatDate(dateTimeFormat, timestamp, 'YYYY')
              }
              return utils.formatDate(dateTimeFormat, timestamp, 'YYYY-MM-DD')
            }
          }
          return utils.formatDate(dateTimeFormat, timestamp, 'YYYY-MM-DD HH:mm')
        }
      }
    })

    if (widget) {
      // Fix touchscreen tablet overlay point dragging crosshair guides
      const chartEvent = (widget as any)._chartEvent
      if (chartEvent && typeof chartEvent.touchMoveEvent === 'function' && typeof chartEvent.touchStartEvent === 'function') {
        const origTouchStart = chartEvent.touchStartEvent.bind(chartEvent)
        const origTouchMove = chartEvent.touchMoveEvent.bind(chartEvent)
        const origTouchEnd = typeof chartEvent.touchEndEvent === 'function' ? chartEvent.touchEndEvent.bind(chartEvent) : null
        const origLongTap = typeof chartEvent.longTapEvent === 'function' ? chartEvent.longTapEvent.bind(chartEvent) : null

        const findNearOverlayPoint = (eventCoord: { x: number, y: number }, tolerance = 32) => {
          const chartStore = (widget as any)?.getChartStore()
          const drawPane = (widget as any).getDrawPaneById('candle_pane')
          if (!chartStore || !drawPane) return null

          const yAxis = drawPane.getYAxisComponentById()
          if (!yAxis) return null

          const clickInfo = chartStore.getClickOverlayInfo()
          const selectedOverlay = clickInfo?.overlay
          const allOverlays = chartStore.getOverlaysByPaneId('candle_pane') || []
          const candidateOverlays = selectedOverlay
            ? [selectedOverlay, ...allOverlays.filter((o: any) => o.id !== selectedOverlay.id)]
            : allOverlays

          for (const overlay of candidateOverlays) {
            if (overlay.lock || !overlay.visible || !overlay.points) continue
            const points = overlay.points
            for (let i = 0; i < points.length; i++) {
              const p = points[i]
              if (!p) continue
              let dataIndex: number | null = null
              if (typeof p.timestamp === 'number') {
                dataIndex = chartStore.timestampToDataIndex(p.timestamp)
              } else if (typeof p.dataIndex === 'number') {
                dataIndex = p.dataIndex
              }
              if (dataIndex === null || typeof p.value !== 'number') continue
              const ptX = chartStore.dataIndexToCoordinate(dataIndex)
              const ptY = yAxis.convertToPixel(p.value)
              if (typeof ptX === 'number' && typeof ptY === 'number') {
                const dist = Math.hypot(eventCoord.x - ptX, eventCoord.y - ptY)
                if (dist <= tolerance) {
                  return { overlay, pointIndex: i, ptX, ptY, paneId: drawPane.getId() }
                }
              }
            }
          }
          return null
        }

        const grabOverlayPoint = (match: { overlay: any, pointIndex: number, ptX: number, ptY: number, paneId: string }, eventCoord: { x: number, y: number }) => {
          const chart = widget
          const chartStore = (chart as any)?.getChartStore()
          if (!chart || !chartStore) return

          // Cancel any chart scroll/fling that may have started
          chartEvent._startScrollCoordinate = null
          if (chartEvent._flingScrollAnimation) {
            chartEvent._flingScrollAnimation.cancel()
            chartEvent._flingScrollAnimation = null
          }

          chartStore.setClickOverlayInfo({
            paneId: match.paneId,
            overlay: match.overlay,
            figureType: 'point',
            figureIndex: match.pointIndex,
            figure: { key: `overlay_figure_point_${match.pointIndex}`, type: 'circle' }
          }, (overlay: Overlay, figure: OverlayEvent<unknown>['figure']) => {
            overlay.onSelected?.call(overlay, { ...eventCoord, chart, overlay, figure })
          }, (overlay: Overlay, figure: OverlayEvent<unknown>['figure']) => {
            overlay.onDeselected?.call(overlay, { ...eventCoord, chart, overlay, figure })
          })

          const pt = (widget as any).convertFromPixel({ x: eventCoord.x, y: eventCoord.y }, { paneId: match.paneId })
          if (typeof match.overlay.startPressedMove === 'function') {
            match.overlay.startPressedMove(pt || {})
          }

          chartStore.setPressedOverlayInfo({
            paneId: match.paneId,
            overlay: match.overlay,
            figureType: 'point',
            figureIndex: match.pointIndex,
            figure: { key: `overlay_figure_point_${match.pointIndex}`, type: 'circle' }
          })

          chartEvent._touchCoordinate = { x: match.ptX, y: match.ptY }
          chartStore.setCrosshair({ x: match.ptX, y: match.ptY, paneId: match.paneId }, { forceInvalidate: true })
          ;(widget as any).updatePane(1)
        }

        chartEvent.touchStartEvent = function (e: any) {
          const chartStore = (widget as any)?.getChartStore()
          const drawPane = (widget as any).getDrawPaneById('candle_pane')
          const mainWidget = drawPane?.getMainWidget()

          const res = origTouchStart(e)

          try {
            const pressed = chartStore?.getPressedOverlayInfo()
            if (pressed && pressed.overlay) {
              if (drawPane && mainWidget && chartEvent._makeWidgetEvent) {
                const event = chartEvent._makeWidgetEvent(e, mainWidget)
                chartEvent._touchCoordinate = { x: event.x, y: event.y }
                chartStore.setCrosshair({ x: event.x, y: event.y, paneId: drawPane.getId() }, { forceInvalidate: true })
              }
            } else if (mainWidget && chartEvent._makeWidgetEvent) {
              const event = chartEvent._makeWidgetEvent(e, mainWidget)
              const match = findNearOverlayPoint(event, 32)
              if (match) {
                grabOverlayPoint(match, event)
                return true
              }
            }
          } catch (err) {
            console.warn('Error in touchStart overlay handling:', err)
          }
          return res
        }

        if (origLongTap) {
          chartEvent.longTapEvent = function (e: any) {
            try {
              const chartStore = (widget as any)?.getChartStore()
              const drawPane = (widget as any).getDrawPaneById('candle_pane')
              const mainWidget = drawPane?.getMainWidget()
              const pressed = chartStore?.getPressedOverlayInfo()
              if ((!pressed || !pressed.overlay) && mainWidget && chartEvent._makeWidgetEvent) {
                const event = chartEvent._makeWidgetEvent(e, mainWidget)
                const match = findNearOverlayPoint(event, 35)
                if (match) {
                  grabOverlayPoint(match, event)
                  return true
                }
              }
            } catch (err) {
              console.warn('Error in longTap overlay handling:', err)
            }
            return origLongTap(e)
          }
        }

        chartEvent.touchMoveEvent = function (e: any) {
          const chartStore = (widget as any)?.getChartStore()
          let pressed = chartStore?.getPressedOverlayInfo()

          const drawPane = (widget as any).getDrawPaneById((pressed && pressed.overlay && pressed.paneId) || 'candle_pane')
          const mainWidget = drawPane?.getMainWidget()

          if ((!pressed || !pressed.overlay) && mainWidget && chartEvent._makeWidgetEvent) {
            const event = chartEvent._makeWidgetEvent(e, mainWidget)
            const match = findNearOverlayPoint(event, 28)
            if (match) {
              grabOverlayPoint(match, event)
              pressed = chartStore?.getPressedOverlayInfo()
            }
          }

          if (pressed && pressed.overlay) {
            if (drawPane && mainWidget && chartEvent._makeWidgetEvent) {
              if (e.cancelable && typeof e.preventDefault === 'function') {
                e.preventDefault()
              }
              const event = chartEvent._makeWidgetEvent(e, mainWidget)
              const bounding = mainWidget.getBounding()
              // Clamp coordinates within main widget bounds so dragging to edges/top never loses touch
              const clampedX = Math.max(0, Math.min(bounding.width, event.x))
              const clampedY = Math.max(0, Math.min(bounding.height, event.y))
              const clampedEvent = { ...event, x: clampedX, y: clampedY }

              // Update overlay point position
              mainWidget.dispatchEvent('pressedMouseMoveEvent', clampedEvent)

              // Keep crosshair active & visible at clamped coordinate
              chartEvent._touchCoordinate = { x: clampedX, y: clampedY }
              chartStore.setCrosshair({ x: clampedX, y: clampedY, paneId: drawPane.getId() }, { forceInvalidate: true })
              return true
            }
          }

          return origTouchMove(e)
        }

        if (origTouchEnd) {
          chartEvent.touchEndEvent = function (e: any) {
            const chartStore = (widget as any)?.getChartStore()
            const pressed = chartStore?.getPressedOverlayInfo()

            if (pressed && pressed.overlay) {
              const drawPane = (widget as any).getDrawPaneById(pressed.paneId || 'candle_pane')
              const mainWidget = drawPane?.getMainWidget()
              if (drawPane && mainWidget && chartEvent._makeWidgetEvent) {
                const event = chartEvent._makeWidgetEvent(e, mainWidget)
                mainWidget.dispatchEvent('mouseUpEvent', event)
              }
              chartStore.setPressedOverlayInfo({
                paneId: pressed.paneId || 'candle_pane',
                overlay: null,
                figureType: 'none',
                figureIndex: -1,
                figure: null
              })
              ;(widget as any).updatePane(1)
            }
            return origTouchEnd(e)
          }
        }
      }


      const createOverlay = widget.createOverlay.bind(widget)
      widget.createOverlay = value => {
        const valueWithHandlers = Array.isArray(value)
          ? value.map(item => restoreOverlayEventHandlers(item))
          : restoreOverlayEventHandlers(value)
        const result = createOverlay(valueWithHandlers)
        const items = Array.isArray(value) ? value : [value]
        if (items.some(item => typeof item !== 'string' && item.visible === false && supportsDrawingVisibility(item.name))) {
          setDrawingRevision(revision => revision + 1)
        }
        return result
      }
      const overrideOverlay = widget.overrideOverlay.bind(widget)
      widget.overrideOverlay = options => {
        const result = overrideOverlay(options)
        const selected = selectedOverlayId()
        if (options.visible !== undefined || (selected && (!options.id || options.id === selected) && options.lock !== undefined)) {
          setDrawingRevision(revision => revision + 1)
        }
        return result
      }

      const watermarkContainer = widget.getDom('candle_pane', 'main')
      if (watermarkContainer) {
        let watermark = document.createElement('div')
        watermark.className = 'klinecharts-pro-watermark'
        if (utils.isString(props.watermark)) {
          const str = (props.watermark as string).replace(/(^\s*)|(\s*$)/g, '')
          watermark.innerHTML = str
        } else {
          watermark.appendChild(props.watermark as Node)
        }
        watermarkContainer.appendChild(watermark)
      }

      const priceUnitContainer = widget.getDom('candle_pane', 'yAxis')
      priceUnitDom = document.createElement('span')
      priceUnitDom.className = 'klinecharts-pro-price-unit'
      priceUnitContainer?.appendChild(priceUnitDom)
    }

    mainIndicators().forEach(indicator => {
      createIndicator(widget, indicator, true, { id: 'candle_pane' }, period())
    })
    const subIndicatorMap = {}
    props.subIndicators!.forEach(indicator => {
      const paneId = createIndicator(widget, indicator, true)
      if (paneId) {
        // @ts-expect-error
        subIndicatorMap[indicator] = paneId
      }
    })
    setSubIndicators(subIndicatorMap)
    const dataLoader: DataLoader = {
      getBars: async ({ type, timestamp, symbol: coreSymbol, period: corePeriod, callback }) => {
        setLoadingVisible(true)
        try {
          const currentSymbol = coreSymbol as SymbolInfo
          const currentPeriod = fromCorePeriod(corePeriod, props.periods)
          const anchor = timestamp ?? Date.now()

          if (type === 'backward') {
            const [, to] = adjustFromTo(currentPeriod, Date.now(), 1)
            const from = (timestamp ?? to) + 1
            const kLineDataList = from <= to
              ? await props.datafeed.getHistoryKLineData(currentSymbol, currentPeriod, from, to)
              : []
            callback(kLineDataList, { forward: true, backward: false })
            props.onDataReady?.()
          } else {
            const [to] = adjustFromTo(currentPeriod, anchor, type === 'forward' ? 1 : 0)
            const [from] = adjustFromTo(currentPeriod, to, 500)
            const kLineDataList = await props.datafeed.getHistoryKLineData(currentSymbol, currentPeriod, from, to)
            callback(kLineDataList, { forward: kLineDataList.length > 0, backward: false })
            props.onDataReady?.()
          }
        } finally {
          setLoadingVisible(false)
        }
      },
      subscribeBar: ({ symbol: coreSymbol, period: corePeriod, callback }) => {
        props.datafeed.subscribe(coreSymbol as SymbolInfo, fromCorePeriod(corePeriod, props.periods), callback)
      },
      unsubscribeBar: ({ symbol: coreSymbol, period: corePeriod }) => {
        props.datafeed.unsubscribe(coreSymbol as SymbolInfo, fromCorePeriod(corePeriod, props.periods))
      }
    }
    widget?.setDataLoader(dataLoader)
    widget?.setSymbol(toCoreSymbol(symbol()))
    widget?.setPeriod(toCorePeriod(period()))

    widget?.subscribeAction('onIndicatorTooltipFeatureClick', eventData => {
      const data = eventData as { feature: { id: string }, indicator?: Indicator }
      if (data.indicator) indicatorAction(data.indicator.id, data.feature.id)
    })
  })

  onCleanup(() => {
    const ref = widgetRef as unknown as HTMLDivElement
    ref?.removeEventListener('mousedown', handleMouseDown, true)
    ref?.removeEventListener('mousemove', trackDrawingPointer)
    ref?.removeEventListener('mouseleave', clearDrawingPointer)
    ref?.removeEventListener('keydown', chartDeleteKey)
    ref?.removeEventListener('contextmenu', openPriceContext)
    window.removeEventListener('resize', documentResize)
    window.removeEventListener('keydown', placeShortcutDrawing)
    window.removeEventListener('blur', clearDrawingPointer)
    dispose(widgetRef!)
  })

  createEffect(() => {
    const s = symbol()
    if (priceUnitDom && s?.priceCurrency) {
      priceUnitDom.innerHTML = s?.priceCurrency.toLocaleUpperCase()
      priceUnitDom.style.display = 'flex'
    } else if (priceUnitDom) {
      priceUnitDom.style.display = 'none'
    }
    const coreSymbol = toCoreSymbol(s)
    const currentSymbol = widget?.getSymbol()
    if (!currentSymbol ||
      currentSymbol.ticker !== coreSymbol.ticker ||
      currentSymbol.pricePrecision !== coreSymbol.pricePrecision ||
      currentSymbol.volumePrecision !== coreSymbol.volumePrecision) {
      widget?.setSymbol(coreSymbol)
    }
  })

  createEffect(() => {
    const corePeriod = toCorePeriod(period())
    const currentPeriod = widget?.getPeriod()
    if (!currentPeriod || currentPeriod.span !== corePeriod.span || currentPeriod.type !== corePeriod.type) {
      widget?.overrideIndicator({ name: 'GUPPY', paneId: 'candle_pane', extendData: corePeriod })
      widget?.setPeriod(corePeriod)
    }
  })

  createEffect(() => {
    const t = theme()
    widget?.setStyles(t)
    const color = t === 'dark' ? '#929AA5' : '#76808F'
    widget?.setStyles({
      indicator: {
        tooltip: {
          features: [
            { id: 'toggle-visibility', code: '\ue903', marginLeft: 8 },
            { id: 'setting', code: '\ue902', marginLeft: 6 },
            { id: 'close', code: '\ue900', marginLeft: 6 }
          ].map(({ id, code, marginLeft }): TooltipFeatureStyle => ({
            id,
            position: 'middle',
            marginLeft,
            marginRight: 0,
            // Center the 14px icons in the 20px indicator title row.
            marginTop: 3,
            marginBottom: 3,
            paddingLeft: 0,
            paddingTop: 0,
            paddingRight: 0,
            paddingBottom: 0,
            type: 'icon_font',
            content: { family: 'icomoon', code },
            borderRadius: 0,
            size: 14,
            color,
            activeColor: color,
            backgroundColor: 'transparent',
            activeBackgroundColor: 'rgba(22, 119, 255, 0.15)'
          }))
        }
      }
    })
  })

  createEffect(() => {
    widget?.setLocale(locale())
  })

  createEffect(() => {
    widget?.setTimezone(timezone().key)
  })

  createEffect(() => {
    if (styles()) {
      widget?.setStyles(styles())
      setWidgetDefaultStyles(lodashClone(widget!.getStyles()))
    }
  })

  createEffect(() => {
    // Reapply after chart theme and style changes, including on fullscreen charts.
    theme()
    const defaults = styles()
    const hidden = legendHidden()
    widget?.setStyles({
      candle: { tooltip: { showRule: hidden ? 'none' : defaults?.candle?.tooltip?.showRule ?? 'always' } },
      indicator: { tooltip: { showRule: hidden ? 'none' : defaults?.indicator?.tooltip?.showRule ?? 'always' } }
    })
  })

  createEffect(() => {
    props.onIndicatorChange?.(mainIndicators(), Object.keys(subIndicators()))
  })

  return (
    <>
      <i class="icon-close klinecharts-pro-load-icon" />
      <Show when={symbolSearchModalVisible()}>
        <SymbolSearchModal
          locale={props.locale}
          datafeed={props.datafeed}
          onSymbolSelected={symbol => { setSymbol(symbol) }}
          onClose={() => { setSymbolSearchModalVisible(false) }} />
      </Show>
      <Show when={indicatorModalVisible()}>
        <IndicatorModal
          locale={props.locale}
          mainIndicators={mainIndicators()}
          subIndicators={subIndicators()}
          onClose={() => { setIndicatorModalVisible(false) }}
          onMainIndicatorChange={data => {
            const newMainIndicators = [...mainIndicators()]
            if (data.added) {
              createIndicator(widget, data.name, true, { id: 'candle_pane' }, period())
              newMainIndicators.push(data.name)
            } else {
              widget?.removeIndicator({ paneId: 'candle_pane', name: data.name })
              newMainIndicators.splice(newMainIndicators.indexOf(data.name), 1)
            }
            setMainIndicators(newMainIndicators)
          }}
          onSubIndicatorChange={data => {
            const newSubIndicators = { ...subIndicators() }
            if (data.added) {
              const paneId = createIndicator(widget, data.name)
              if (paneId) {
                // @ts-expect-error
                newSubIndicators[data.name] = paneId
              }
            } else {
              if (data.paneId) {
                widget?.removeIndicator({ paneId: data.paneId, name: data.name })
                // @ts-expect-error
                delete newSubIndicators[data.name]
              }
            }
            setSubIndicators(newSubIndicators)
          }} />
      </Show>
      <Show when={timezoneModalVisible()}>
        <TimezoneModal
          locale={props.locale}
          timezone={timezone()}
          onClose={() => { setTimezoneModalVisible(false) }}
          onConfirm={setTimezone}
        />
      </Show>
      <Show when={settingModalVisible()}>
        <SettingModal
          locale={props.locale}
          currentStyles={utils.clone(widget!.getStyles())}
          currentYAxis={(() => {
            const yAxis = widget!.getYAxes({ paneId: 'candle_pane' })[0] as any
            return { name: yAxis?.name ?? 'normal', reverse: yAxis?.reverse ?? false }
          })()}
          onClose={() => { setSettingModalVisible(false) }}
          onChange={style => {
            widget?.setStyles(style)
          }}
          onYAxisChange={(key, value) => {
            widget?.overrideYAxis({ paneId: 'candle_pane', [key]: value } as any)
          }}
          onRestoreDefault={(options: SelectDataSourceItem[]) => {
            const style = {}
            options.filter(option => !option.key.startsWith('axis.')).forEach(option => {
              const key = option.key
              lodashSet(style, key, utils.formatValue(widgetDefaultStyles(), key))
            })
            widget?.setStyles(style)
            widget?.overrideYAxis({ paneId: 'candle_pane', name: 'normal', reverse: false })
          }}
        />
      </Show>
      <Show when={screenshotUrl().length > 0}>
        <ScreenshotModal
          locale={props.locale}
          url={screenshotUrl()}
          onClose={() => { setScreenshotUrl('') }}
        />
      </Show>
      <Show when={indicatorSettingModalParams().visible}>
        <IndicatorSettingModal
          minutes={period().multiplier * (period().timespan === 'minute' ? 1 : period().timespan === 'hour' ? 60 : 1440)}
          locale={props.locale}
          params={indicatorSettingModalParams()}
          onClose={() => { setIndicatorSettingModalParams({ visible: false, indicatorName: '', paneId: '', calcParams: [] }) }}
          onConfirm={(params) => {
            const modalParams = indicatorSettingModalParams()
            if (modalParams.indicatorName === 'LIQUIDATION') {
              params[2] = rememberWindow(params[2])
              params[3] = Number(params[3]) === 1 ? 1 : 0
              try { localStorage.setItem('moc_liquidation_sweeps', String(params[4])) } catch { /* Session only */ }
              try { localStorage.setItem(liquidationScaleKey, String(params[3])) } catch { /* Session only. */ }
            }
            if (modalParams.indicatorName === 'MOC_SIGNALS') {
              try { localStorage.setItem('moc.signals.v1', JSON.stringify(params.map(Number))) } catch { /* Session only */ }
            }
            if (modalParams.indicatorName === 'RSI_DIV') {
              for (let i = 0; i < params.length; i++) params[i] = Number(params[i])
              try { localStorage.setItem('moc.rsi.div.v1', JSON.stringify(params)) } catch { /* Session only */ }
            }
            if (modalParams.indicatorName === 'CVD') {
              for (let i = 1; i < params.length; i++) params[i] = Number(params[i])
              try { localStorage.setItem('moc.cvd.v1', JSON.stringify(params)) } catch { /* Session only */ }
            }
            widget?.overrideIndicator({ name: modalParams.indicatorName, paneId: modalParams.paneId, calcParams: params })
          }}
        />
      </Show>
      <PeriodBar
        liquidationDays={mainIndicators().includes('LIQUIDATION') ? liquidationDays() : undefined}
        onLiquidationWindow={value => {
          const indicator = widget?.getIndicators({ name: 'LIQUIDATION' })[0]
          if (!indicator) return
          const params = indicator.calcParams.slice()
          params[2] = rememberWindow(value)
          widget?.overrideIndicator({ id: indicator.id, name: indicator.name, calcParams: params })
        }}
        legendHidden={legendHidden()}
        onLegendToggle={toggleLegend}
        locale={props.locale}
        symbol={symbol()}
        spread={drawingBarVisible()}
        period={period()}
        periods={props.periods}
        drawingHistory={drawingHistory()}
        selectedDrawing={selectedDrawing()}
        onToggleDrawingLock={toggleDrawingLock}
        onToggleDrawingVisibility={toggleDrawingVisibility}
        onSelectedDrawingSettings={() => openDrawingSettings(getSelectedDrawing())}
        onDeleteSelectedDrawing={removeSelectedDrawing}
        onAddSelectedPriceAlert={addSelectedPriceAlert}
        tradeMarkersVisible={tradeMarkersVisible()}
        onTradeMarkersToggle={props.onTradeMarkersToggle ? () => {
          setTradeMarkersVisible(!tradeMarkersVisible())
          props.onTradeMarkersToggle?.()
        } : undefined}
        onMenuClick={async () => {
          try {
            await startTransition(() => setDrawingBarVisible(!drawingBarVisible()))
            widget?.resize()
          } catch (e) { }
        }}
        onSymbolClick={() => { setSymbolSearchModalVisible(!symbolSearchModalVisible()) }}
        onPeriodChange={(p) => {
          setPeriod(p)
          props.onPeriodChange?.(p)
        }}
        onIndicatorClick={() => { setIndicatorModalVisible((visible => !visible)) }}
        onTimezoneClick={() => { setTimezoneModalVisible((visible => !visible)) }}
        onSettingClick={() => { setSettingModalVisible((visible => !visible)) }}
        onScreenshotClick={() => {
          if (widget) {
            const url = widget.getConvertPictureUrl(true, 'jpeg', props.theme === 'dark' ? '#151517' : '#ffffff')
            setScreenshotUrl(url)
          }
        }}
      />
      <Show when={positionSettingsOverlay()} keyed>
        {overlay => (
          <PositionSettings
            overlay={overlay}
            onClose={() => setOverlaySettingModalParams({ visible: false, overlay: null })}
            onSave={settings => {
              widget?.overrideOverlay({ id: overlay.id, ...settings })
              setOverlaySettingModalParams({ visible: false, overlay: null })
            }}
          />
        )}
      </Show>
      <Show when={overlaySettingModalParams().visible && !positionSettingsOverlay()}>
        <OverlaySettingModal
          locale={props.locale}
          overlay={overlaySettingModalParams().overlay!}
          defaultLineStyle={getDefaultDrawingLineStyle()}
          onClose={() => { setOverlaySettingModalParams({ visible: false, overlay: null }) }}
          onLiveUpdate={(extendData, styles) => {
            const params = overlaySettingModalParams()
            if (params.overlay) {
              const overrideParams: any = { id: params.overlay.id, extendData }
              if (styles) {
                overrideParams.styles = styles
              }
              widget?.overrideOverlay(overrideParams)
            }
          }}
          onCancelRevert={(initialExtendData, initialStyles) => {
            const params = overlaySettingModalParams()
            if (params.overlay) {
              const overrideParams: any = { id: params.overlay.id, extendData: initialExtendData }
              if (initialStyles) {
                overrideParams.styles = initialStyles
              }
              widget?.overrideOverlay(overrideParams)
            }
          }}
          onConfirm={(extendData, styles) => {
            const params = overlaySettingModalParams()
            if (params.overlay) {
              const overrideParams: any = { id: params.overlay.id, extendData }
              if (styles) {
                overrideParams.styles = styles
              }
              widget?.overrideOverlay(overrideParams)
            }
          }}
        />
      </Show>
      <div
        class="klinecharts-pro-content"
        onKeyDown={event => {
          if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing && cancelActiveDrawing()) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}>
        <Show when={loadingVisible()}>
          <Loading />
        </Show>
        <Show when={drawingBarVisible()}>
          <DrawingBar
            locale={props.locale}
            drawingOptions={drawingOptions()}
            activeDrawingName={activeDrawing()?.name}
            hiddenDrawings={hiddenDrawings()}
            onShowDrawing={id => widget?.overrideOverlay({ id, visible: true })}
            onDrawingItemClick={selectDrawingTool}
            onModeChange={mode => {
              setDrawingOptions(options => ({ ...options, mode }))
              widget?.overrideOverlay({ mode })
            }}
            onLockChange={lock => {
              setDrawingOptions(options => ({ ...options, lock }))
              widget?.overrideOverlay({ lock })
            }}
            onVisibleChange={visible => {
              setDrawingOptions(options => ({ ...options, visible }))
              widget?.overrideOverlay({ visible })
            }}
            onRemoveClick={removeDrawings} />
        </Show>
        <div
          ref={widgetRef}
          tabIndex={0}
          class='klinecharts-pro-widget'
          data-drawing-bar-visible={drawingBarVisible()} />
      </div>
    </>
  )
}

export default ChartProComponent
