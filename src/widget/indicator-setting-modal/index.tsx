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

import { Component, createSignal, Show } from 'solid-js'

import { utils } from 'klinecharts'

import { Modal, Input } from '../../component'

import i18n from '../../i18n'

import data from './data'
import { pivotStudy } from '../../pivotRadius'
import { liquidationWindows } from '../../liquidationWindow'

export interface IndicatorSettingModalProps {
  minutes: number
  locale: string
  params: { indicatorName: string, paneId: string, calcParams: any[] }
  onClose: () => void
  onConfirm: (calcParams: any) => void
}

const IndicatorSettingModal: Component<IndicatorSettingModalProps> = props => {
  const [calcParams, setCalcParams] = createSignal(utils.clone(props.params.calcParams))
  const changeCvd = (i: number, value: number) => setCalcParams(params => params.map((p, j) => i === j ? value : p))
  const [customWindow, setCustomWindow] = createSignal(!liquidationWindows.some(p => p.days === Number(calcParams()[2])))

  const getConfig: (name: string) => any[] = (name: string) => {
    // @ts-expect-error
    return data[name]
  }

  return (
    <Modal
      class={['GUPPY', 'CVD', 'RSI_DIV'].includes(props.params.indicatorName) ? 'klinecharts-pro-scrollable-indicator-modal' : undefined}
      title={props.params.indicatorName === 'STOCH_RSI' ? i18n('stoch_rsi', props.locale) : props.params.indicatorName}
      width={['GUPPY', 'CVD', 'RSI_DIV'].includes(props.params.indicatorName) ? 390 : 360}
      buttons={[
        {
          type: 'confirm',
          children: i18n('confirm', props.locale),
          onClick: () => {
            const config = getConfig(props.params.indicatorName)
            const params: any[] = []
            utils.clone(calcParams()).forEach((param: any, i: number) => {
              if (!utils.isValid(param) || param === '') {
                if (config[i] && 'default' in config[i]) {
                  params.push(config[i]['default'])
                }
              } else {
                params.push(param)
              }
            })
            props.onConfirm(params)
            props.onClose()
          }
        }
      ]}
      onClose={props.onClose}>
      <div class={`klinecharts-pro-indicator-setting-modal-content${['GUPPY', 'CVD', 'RSI_DIV'].includes(props.params.indicatorName) ? ' guppy-settings' : ''}`}>
        {
          getConfig(props.params.indicatorName).map((d, i) => {
            const label = i18n(d.paramNameKey, props.locale)
            const updateParam = (value: string | number) => setCalcParams(params => params.map((param, index) => index === i ? value : param))

            return (
              <>
                <Show when={d.paramNameKey === 'cvd_reset'}>
                  <span>Calculation</span>
                  <select class="indicator-setting-select" aria-label="Calculation" value={String(calcParams()[12] ?? 0)}
                    onChange={event => changeCvd(12, Number(event.currentTarget.value))}>
                    <option value="0">Standard</option><option value="1">Adjusted</option>
                  </select>
                  <Show when={Number(calcParams()[12]) === 1}>
                    <span>Lookback (days)</span>
                    <Input value={calcParams()[13]} min={1} max={90} precision={0} onChange={v => changeCvd(13,Number(v)||30)}/>
                    <span>CVD EMA length</span>
                    <Input value={calcParams()[14]} min={1} max={100} precision={0} onChange={v => changeCvd(14,Number(v)||5)}/>
                    <small style={{'grid-column':'1 / -1','line-height':1.4,opacity:0.8}}>Subtracts typical signed flow using preceding bars. EMA 1 disables smoothing. Short timeframes require more history.</small>
                  </Show>
                  <span>Divergence direction</span>
                  <select class="indicator-setting-select" aria-label="Divergence direction" value={String(calcParams()[15] ?? 0)}
                    onChange={event => changeCvd(15, Number(event.currentTarget.value))}>
                    <option value="0">Regular</option><option value="1">Inverse</option>
                  </select>
                  <button type="button" style={{'grid-column':'1 / -1',background:'transparent',color:'#81beff',border:'1px solid #365277','border-radius':'5px',padding:'7px',cursor:'pointer'}}
                    onClick={() => setCalcParams(p => ['weekly',5,30,1,0,1,...p.slice(6,10),0,0,1,30,5,1])}>Load Study 07 settings (4H)</button>
                  <small style={{'grid-column':'1 / -1','line-height':1.4,opacity:0.8}}>Use a 4H chart for Study 07. Inverse flips divergence colours, alerts and enabled bias votes. No orders are placed.</small>
                </Show>
                <Show when={d.paramNameKey === 'cvd_opt0'}>
                  <span>Auto pivot by timeframe</span>
                  <input type="checkbox" aria-label="Auto pivot by timeframe" checked={Number(calcParams()[10]) === 1}
                    onChange={event => setCalcParams(params => params.map((p, index) => index === 10 ? Number(event.currentTarget.checked) : p))}/>
                  <span>Early divergence</span>
                  <select class="indicator-setting-select" aria-label="Early divergence"
                    value={String(calcParams()[11] ?? 0)}
                    onChange={event => setCalcParams(params => params.map((p, index) => index === 11 ? Number(event.currentTarget.value) : p))}>
                    <option value="0">Off</option>
                    <option value="1">At candle close</option>
                    <option value="2">After 1 bar</option>
                  </select>
                  <Show when={Number(calcParams()[11]) > 0}>
                    <small style={{ 'grid-column': '1 / -1', opacity: 0.8, 'line-height': 1.4 }}>
                      Dotted previews can disappear. Alerts and gold badges wait for confirmation.
                    </small>
                  </Show>
                </Show>
                <span>{label}</span>
                {d.paramNameKey === 'cvd_opt0' && Number(calcParams()[10]) === 1 && pivotStudy[props.minutes]?.[0] ? (
                  <strong>{pivotStudy[props.minutes]?.[0]} (Auto)</strong>
                ) : d.paramNameKey === 'liq_window' ? (
                  <div>
                    <select class="indicator-setting-select" aria-label={label}
                      value={customWindow() ? 'custom' : String(calcParams()[i])}
                      onChange={event => {
                        const value = event.currentTarget.value
                        setCustomWindow(value === 'custom')
                        updateParam(value === 'custom' ? Math.max(1, Number(calcParams()[i])) : Number(value))
                      }}>
                      {liquidationWindows.map(p => <option value={String(p.days)}>{p.label}</option>)}
                      <option value="custom">Custom days</option>
                    </select>
                    {customWindow() && <Input style={{ width: '200px' }} value={calcParams()[i]}
                      min={1} max={730} precision={0} onChange={updateParam}/>}
                  </div>
                ) : d.options ? (
                  <select
                    class="indicator-setting-select"
                    aria-label={label}
                    value={calcParams()[i] ?? d.default}
                    onChange={event => updateParam(event.currentTarget.value)}
                  >
                    {d.options.map(({ value, label }: { value: string, label: string }) => (
                      <option value={value}>{i18n(label, props.locale)}</option>
                    ))}
                  </select>
                ) : d.toggle ? (
                  <input
                    type="checkbox"
                    aria-label={label}
                    checked={calcParams()[i] === 1}
                    onChange={event => updateParam(Number(event.currentTarget.checked))}
                  />
                ) : (
                  <Input
                    style={{ width: ['GUPPY', 'CVD', 'RSI_DIV'].includes(props.params.indicatorName) ? '80px' : '200px' }}
                    value={calcParams()[i] ?? ''}
                    precision={d.precision}
                    min={d.min}
                    max={d.max ?? Number.MAX_SAFE_INTEGER}
                    onChange={updateParam}/>
                )}
              </>
            )
          })
        }
      </div>
      
    </Modal>
  )
}

export default IndicatorSettingModal
