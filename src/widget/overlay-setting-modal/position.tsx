import { createSignal, For, Show } from 'solid-js'
import type { Overlay, OverlayCreate } from 'klinecharts'
import { Modal } from '../../component'
import { positionQuantity, positionTool, validPosition } from '../../extension/position'

interface PositionSettingsProps {
  overlay: Overlay
  onSave: (settings: Pick<OverlayCreate, 'points' | 'extendData'>) => void
  onClose: () => void
}

export default function PositionSettings(props: PositionSettingsProps) {
  const tool = positionTool(props.overlay.name)!
  const priceFields = [
    { index: 0, label: 'Entry price' },
    { index: 2, label: 'Target price' },
    { index: 3, label: 'Stop price' }
  ]
  const [prices, setPrices] = createSignal(priceFields.map(({ index }) =>
    String(Number(props.overlay.points[index]?.value?.toPrecision(12) ?? 0))))
  const [quantity, setQuantity] = createSignal(String(positionQuantity(props.overlay) ?? ''))
  const [error, setError] = createSignal('')

  const save = () => {
    const [entry, target, stop] = prices().map(Number)
    if (!validPosition(tool.direction, entry, target, stop)) {
      setError(tool.direction === 1
        ? 'Use positive prices in this order from low to high: stop, entry, target.'
        : 'Use positive prices in this order from low to high: target, entry, stop.')
      return
    }
    const size = quantity().trim() === '' ? null : Number(quantity())
    if (size !== null && (!Number.isFinite(size) || size <= 0)) {
      setError('Enter a positive quantity or leave it blank.')
      return
    }
    const values = [entry, entry, target, stop]
    props.onSave({
      points: props.overlay.points.map((point, index) => ({ ...point, value: values[index] })),
      extendData: { quantity: size }
    })
  }

  return (
    <Modal class="klinecharts-pro-position-settings" width={312} title={tool.label} onClose={props.onClose}>
      <form role="dialog" aria-label={tool.label} onSubmit={event => { event.preventDefault(); save() }}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            props.onClose()
          }
        }}>
        <For each={priceFields}>{(field, index) => (
          <label>
            {field.label}
            <input inputmode="decimal" value={prices()[index()]} onInput={event => {
              const value = event.currentTarget.value
              setPrices(previous => previous.map((price, i) => i === index() ? value : price))
            }} />
          </label>
        )}</For>
        <label>
          Quantity (optional)
          <input inputmode="decimal" value={quantity()} onInput={event => setQuantity(event.currentTarget.value)} />
        </label>
        <Show when={error()}><div class="position-settings-error" role="alert">{error()}</div></Show>
        <div class="position-settings-buttons">
          <button type="button" class="klinecharts-pro-button cancel" onClick={props.onClose}>Cancel</button>
          <button type="submit" class="klinecharts-pro-button confirm">Apply</button>
        </div>
      </form>
    </Modal>
  )
}
