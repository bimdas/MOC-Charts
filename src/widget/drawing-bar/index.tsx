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

import { Component, For, Show, createMemo, createSignal } from 'solid-js'

import { Overlay, OverlayCreate, OverlayMode } from 'klinecharts'

import { List } from '../../component'
import { positionTools } from '../../extension/position'
import i18n from '../../i18n'
import {
  createSingleLineOptions, createMoreLineOptions,
  createPolygonOptions, createFibonacciOptions, createWaveOptions,
  createMagnetOptions,
  Icon
} from './icons'

export interface DrawingBarProps {
  locale: string
  drawingOptions: Pick<Overlay, 'mode' | 'lock' | 'visible'>
  activeDrawingName?: string
  hiddenDrawings: Overlay[]
  onShowDrawing: (id: string) => void
  onDrawingItemClick: (overlay: OverlayCreate) => void
  onModeChange: (mode: OverlayMode) => void,
  onLockChange: (lock: boolean) => void
  onVisibleChange: (visible: boolean) => void
  onRemoveClick: (groupId: string) => void
}

const PositionIcon: Component<{ direction?: 1 | -1 }> = props => (
  <svg class="position-tool-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none"
    stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="4" cy="5" r="1.7" />
    <circle cx="4" cy="19" r="1.7" />
    <path d="M5.7 5H20M5.7 19H20" />
    {props.direction === undefined
      ? <path d="M7.5 12H17m3 0 1.5 1.5L23 12" />
      : <>
        <path d="M7.5 12H10M17 12H20" />
        <path class={props.direction === 1 ? 'position-long' : 'position-short'}
          d={props.direction === 1
            ? 'M12 9.4v5.2h3.1'
            : 'M15.3 9.4h-2.1a1.3 1.3 0 0 0 0 2.6h.8a1.3 1.3 0 0 1 0 2.6h-2.1'} />
      </>}
  </svg>
)

export const DRAWING_GROUP_ID = 'drawing_tools'

const DrawingBar: Component<DrawingBarProps> = props => {
  const [singleLineIcon, setSingleLineIcon] = createSignal('segment')
  const [moreLineIcon, setMoreLineIcon] = createSignal('priceChannelLine')
  const [polygonIcon, setPolygonIcon] = createSignal('circle')
  const [fibonacciIcon, setFibonacciIcon] = createSignal('fibonacciSegment')
  const [waveIcon, setWaveIcon] = createSignal('xabcd')

  const [modeIcon, setModeIcon] = createSignal('weak_magnet')
  const mode = () => props.drawingOptions.mode
  const lock = () => props.drawingOptions.lock
  const visible = () => props.drawingOptions.visible

  const [popoverKey, setPopoverKey] = createSignal('')

  const overlays = createMemo(() => {
    return [
      { key: 'singleLine', icon: singleLineIcon(), list: createSingleLineOptions(props.locale), setter: setSingleLineIcon },
      { key: 'moreLine', icon: moreLineIcon(), list: createMoreLineOptions(props.locale), setter: setMoreLineIcon },
      { key: 'polygon', icon: polygonIcon(), list: createPolygonOptions(props.locale), setter: setPolygonIcon },
      { key: 'fibonacci', icon: fibonacciIcon(), list: createFibonacciOptions(props.locale), setter: setFibonacciIcon },
      { key: 'wave', icon: waveIcon(), list: createWaveOptions(props.locale), setter: setWaveIcon }
    ]
  })

  const modes = createMemo(() => createMagnetOptions(props.locale))
  const hiddenDrawingsLabel = () => i18n('hidden_drawings', props.locale)

  return (
    <div
      class="klinecharts-pro-drawing-bar">
      {
        overlays().map(item => (
          <div
            class="item"
            tabIndex={0}
            onFocusOut={event => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPopoverKey('')
            }}>
            <button
              type="button"
              class="drawing-tool"
              title={item.list.find(option => option.key === item.icon)?.text as string | undefined}
              aria-pressed={props.activeDrawingName === item.icon}
              onClick={() => { props.onDrawingItemClick({ groupId: DRAWING_GROUP_ID, name: item.icon, visible: visible(), lock: lock(), mode: mode() as OverlayMode }) }}>
              <Icon name={item.icon} />
            </button>
            <div
              class="icon-arrow"
              onClick={() => {
                if (item.key === popoverKey()) {
                  setPopoverKey('')
                } else {
                  setPopoverKey(item.key)
                }
              }}>
              <svg
                class={item.key === popoverKey() ? 'rotate' : ''}
                viewBox="0 0 4 6">
                <path d="M1.07298,0.159458C0.827521,-0.0531526,0.429553,-0.0531526,0.184094,0.159458C-0.0613648,0.372068,-0.0613648,0.716778,0.184094,0.929388L2.61275,3.03303L0.260362,5.07061C0.0149035,5.28322,0.0149035,5.62793,0.260362,5.84054C0.505822,6.05315,0.903789,6.05315,1.14925,5.84054L3.81591,3.53075C4.01812,3.3556,4.05374,3.0908,3.92279,2.88406C3.93219,2.73496,3.87113,2.58315,3.73964,2.46925L1.07298,0.159458Z" stroke="none" stroke-opacity="0"/>
              </svg>
            </div>
            {
              item.key === popoverKey() && (
                <List class="list">
                  {
                    item.list.map(data => (
                      <li
                        onClick={() => {
                          item.setter(data.key)
                          props.onDrawingItemClick({ groupId: DRAWING_GROUP_ID, name: data.key, lock: lock(), mode: mode() as OverlayMode })
                          setPopoverKey('')
                        }}>
                        <Icon name={data.key}/>
                        <span style="padding-left:8px">{data.text}</span>
                      </li>
                    ))
                  }
                </List>
              )
            }
          </div>
        ))
      }
      <div
        class="item position-tools"
        onFocusOut={event => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPopoverKey('')
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && popoverKey() === 'position') {
            event.currentTarget.querySelector('button')?.focus()
            setPopoverKey('')
            event.stopPropagation()
          }
        }}>
        <button
          type="button"
          class="drawing-tool position-tools-toggle"
          title="Position tools"
          aria-label="Position tools"
          aria-expanded={popoverKey() === 'position'}
          aria-pressed={positionTools.some(tool => tool.name === props.activeDrawingName)}
          onClick={() => setPopoverKey(popoverKey() === 'position' ? '' : 'position')}>
          <PositionIcon />
        </button>
        {popoverKey() === 'position' && (
          <List class="list position-tools-list">
            {positionTools.map(tool => (
              <li>
                <button type="button" onClick={() => {
                  props.onDrawingItemClick({
                    name: tool.name, paneId: 'candle_pane', groupId: DRAWING_GROUP_ID,
                    visible: visible(), lock: lock(), mode: mode()
                  })
                  setPopoverKey('')
                }}>
                  <PositionIcon direction={tool.direction} />
                  {tool.label}
                </button>
              </li>
            ))}
          </List>
        )}
      </div>
      <div
        class="item">
        <button
          type="button"
          class="drawing-tool"
          title={i18n('ruler', props.locale)}
          aria-pressed={props.activeDrawingName === 'ruler'}
          onClick={() => { props.onDrawingItemClick({ name: 'ruler', lock: lock(), mode: mode() as OverlayMode }) }}>
          <Icon name="ruler" />
        </button>
      </div>
      <span class="split-line"/>
      <div
        class="item"
        tabIndex={0}
        onBlur={() => { setPopoverKey('') }}>
        <span
          style="width:32px;height:32px"
          onClick={() => {
            let currentMode = modeIcon()
            if (mode() !== 'normal') {
              currentMode = 'normal'
            }
            props.onModeChange(currentMode as OverlayMode)
          }}>
          {
            modeIcon() === 'weak_magnet'
              ? (mode() === 'weak_magnet' ? <Icon name="weak_magnet" class="selected"/> : <Icon name="weak_magnet"/>) 
              : (mode() === 'strong_magnet' ? <Icon name="strong_magnet" class="selected"/> : <Icon name="strong_magnet"/>)
          }
        </span>
        <div
          class="icon-arrow"
          onClick={() => {
            if (popoverKey() === 'mode') {
              setPopoverKey('')
            } else {
              setPopoverKey('mode')
            }
          }}>
          <svg
            class={popoverKey() === 'mode' ? 'rotate' : ''}
            viewBox="0 0 4 6">
            <path d="M1.07298,0.159458C0.827521,-0.0531526,0.429553,-0.0531526,0.184094,0.159458C-0.0613648,0.372068,-0.0613648,0.716778,0.184094,0.929388L2.61275,3.03303L0.260362,5.07061C0.0149035,5.28322,0.0149035,5.62793,0.260362,5.84054C0.505822,6.05315,0.903789,6.05315,1.14925,5.84054L3.81591,3.53075C4.01812,3.3556,4.05374,3.0908,3.92279,2.88406C3.93219,2.73496,3.87113,2.58315,3.73964,2.46925L1.07298,0.159458Z" stroke="none" stroke-opacity="0"/>
          </svg>
        </div>
        {
          popoverKey() === 'mode' && (
            <List class="list">
              {
                modes().map(data => (
                  <li
                    onClick={() => {
                      setModeIcon(data.key)
                      props.onModeChange(data.key as OverlayMode)
                      setPopoverKey('')
                    }}>
                    <Icon name={data.key}/>
                    <span style="padding-left:8px">{data.text}</span>
                  </li>
                ))
              }
            </List>
          )
        }
      </div>
      <div
        class="item">
        <span
          style="width:32px;height:32px"
          onClick={() => { props.onLockChange(!lock()) }}>
          {
            lock() ? <Icon name="lock"/> : <Icon name="unlock" />
          }
        </span>
      </div>
      <div
        class="item"
        onFocusOut={event => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPopoverKey('')
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && popoverKey() === 'hidden-drawings') {
            setPopoverKey('')
            event.currentTarget.querySelector<HTMLButtonElement>('.hidden-drawings-toggle')?.focus()
            event.stopPropagation()
          }
        }}>
        <span
          style="width:32px;height:32px"
          onClick={() => { props.onVisibleChange(!visible()) }}>
          {
            visible() ? <Icon name="visible" /> : <Icon name="invisible" />
          }
        </span>
        <Show when={props.hiddenDrawings.length > 0}>
          <button type="button" class="icon-arrow hidden-drawings-toggle" title={hiddenDrawingsLabel()}
            aria-label={hiddenDrawingsLabel()} aria-expanded={popoverKey() === 'hidden-drawings'}
            onClick={() => setPopoverKey(popoverKey() === 'hidden-drawings' ? '' : 'hidden-drawings')}>
            <svg viewBox="0 0 8 12" aria-hidden="true"><path d="m2 2 4 4-4 4" fill="none" stroke="currentColor" stroke-width="2" /></svg>
          </button>
          <Show when={popoverKey() === 'hidden-drawings'}>
            <ul class="klinecharts-pro-list list hidden-drawings-list" aria-label={hiddenDrawingsLabel()}>
              <For each={props.hiddenDrawings}>{drawing => {
                const name = overlays().flatMap(group => group.list).find(option => option.key === drawing.name)?.text
                const point = drawing.points[0]
                const detail = point?.value?.toLocaleString(undefined, { maximumSignificantDigits: 12 })
                  ?? (point?.timestamp ? new Date(point.timestamp).toLocaleString() : '')
                return <li><button type="button" onClick={() => {
                  setPopoverKey('')
                  props.onShowDrawing(drawing.id)
                }}>
                  <Icon name={drawing.name} />
                  <span>{name ?? drawing.name}{detail && <small>{detail}</small>}</span>
                </button></li>
              }}</For>
            </ul>
          </Show>
        </Show>
      </div>
      <span class="split-line"/>
      <div
        class="item">
        <span
          style="width:32px;height:32px"
          onClick={() => { props.onRemoveClick(DRAWING_GROUP_ID) }}>
          <Icon name="remove" />
        </span>
      </div>
    </div>
  )
}

export default DrawingBar
