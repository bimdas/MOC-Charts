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

import { Component } from 'solid-js'

import { Modal, List, Checkbox } from '../../component'

import i18n from '../../i18n'

type OnIndicatorChange = (
  params: {
    name: string
    paneId: string
    added: boolean
  }
) => void

export interface IndicatorModalProps {
  locale: string
  mainIndicators: string[]
  subIndicators: object
  onMainIndicatorChange: OnIndicatorChange
  onSubIndicatorChange: OnIndicatorChange
  onClose: () => void
}

const IndicatorModal: Component<IndicatorModalProps> = props => {

  const row = (name: string, checked: boolean, paneId: string, change: OnIndicatorChange) => (
    <li class="row" onClick={() => change({ name, paneId, added: !checked })}>
      <Checkbox checked={checked} label={i18n(name.toLowerCase(), props.locale)}/>
    </li>
  )
  const mainRow = (name: string) =>
    row(name, props.mainIndicators.includes(name), 'candle_pane', props.onMainIndicatorChange)
  const subRow = (name: string) => {
    const panes = props.subIndicators as Record<string, string>
    return row(name, name in panes, panes[name] ?? '', props.onSubIndicatorChange)
  }

  return (
    <Modal
      class="klinecharts-pro-scrollable-indicator-modal"
      title={i18n('indicator', props.locale)}
      width={400}
      onClose={props.onClose}>
      <List
        class="klinecharts-pro-indicator-modal-list">
        <li class="title">{i18n('moc_indicator', props.locale)}</li>
        {mainRow('MOC_SIGNALS')}
        {mainRow('LIQUIDITY')}
        {mainRow('LIQUIDATION')}
        {subRow('CVD')}
        {subRow('RSI_DIV')}
        <li class="title">{i18n('main_indicator', props.locale)}</li>
        {['MA', 'EMA', 'SMA', 'BOLL', 'SAR', 'BBI', 'GUPPY'].map(mainRow)}
        <li class="title">{i18n('sub_indicator', props.locale)}</li>
        {[
          'MA', 'EMA', 'VOL', 'MACD', 'BOLL', 'KDJ',
          'RSI', 'STOCH_RSI', 'BIAS', 'BRAR', 'CCI', 'DMI',
          'CR', 'PSY', 'DMA', 'TRIX', 'OBV',
          'VR', 'WR', 'MTM', 'EMV', 'SAR',
          'SMA', 'ROC', 'PVT', 'BBI', 'AO'
        ].map(subRow)}
      </List>
    </Modal>
  )
}

export default IndicatorModal
