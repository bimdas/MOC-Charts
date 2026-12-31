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

export default {
  AO: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 5 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 34 }
  ],
  BIAS: [
    { paramNameKey: 'BIAS1', precision: 0, min: 1, styleKey: 'lines[0].color' },
    { paramNameKey: 'BIAS2', precision: 0, min: 1, styleKey: 'lines[1].color' },
    { paramNameKey: 'BIAS3', precision: 0, min: 1, styleKey: 'lines[2].color' },
    { paramNameKey: 'BIAS4', precision: 0, min: 1, styleKey: 'lines[3].color' },
    { paramNameKey: 'BIAS5', precision: 0, min: 1, styleKey: 'lines[4].color' }
  ],
  BOLL: [
    { paramNameKey: 'period', precision: 0, min: 1, default: 20 },
    { paramNameKey: 'standard_deviation', precision: 2, min: 1, default: 2 }
  ],
  BRAR: [
    { paramNameKey: 'period', precision: 0, min: 1, default: 26 }
  ],
  BBI: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 3 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 6 },
    { paramNameKey: 'params_3', precision: 0, min: 1, default: 12 },
    { paramNameKey: 'params_4', precision: 0, min: 1, default: 24 }
  ],
  CCI: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 20 }
  ],
  CR: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 26 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 10 },
    { paramNameKey: 'params_3', precision: 0, min: 1, default: 20 },
    { paramNameKey: 'params_4', precision: 0, min: 1, default: 40 },
    { paramNameKey: 'params_5', precision: 0, min: 1, default: 60 }
  ],
  DMA: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 10 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 50 },
    { paramNameKey: 'params_3', precision: 0, min: 1, default: 10 }
  ],
  DMI: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 14 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 6 }
  ],
  EMV: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 14 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 9 }
  ],
  EMA: [
    { paramNameKey: 'EMA1', precision: 0, min: 1, styleKey: 'lines[0].color' },
    { paramNameKey: 'EMA2', precision: 0, min: 1, styleKey: 'lines[1].color' },
    { paramNameKey: 'EMA3', precision: 0, min: 1, styleKey: 'lines[2].color' },
    { paramNameKey: 'EMA4', precision: 0, min: 1, styleKey: 'lines[3].color' },
    { paramNameKey: 'EMA5', precision: 0, min: 1, styleKey: 'lines[4].color' }
  ],
  LIQUIDATION: [
    { paramNameKey: 'heat_opacity', precision: 0, min: 1, max: 100, default: 85 },
    { paramNameKey: 'liq_cutoff', precision: 0, min: 0, max: 99, default: 10 },
    { paramNameKey: 'liq_window', default: 90 },
    { paramNameKey: 'liq_scale', default: '0', options: [
      { value: '0', label: 'liq_loaded' },
      { value: '1', label: 'liq_24h' }
    ] },
    { paramNameKey: 'liq_sweeps', toggle: true, default: 1 }
  ],
  MOC_SIGNALS: [
    { paramNameKey: 'moc_grade', toggle: true, default: 0 },
    { paramNameKey: 'moc_lines', toggle: true, default: 1 },
    { paramNameKey: 'moc_result', toggle: true, default: 1 },
    { paramNameKey: 'moc_checklist', toggle: true, default: 1 }
  ],
  LIQUIDITY: [
    { paramNameKey: 'heat_opacity', precision: 0, min: 1, max: 100, default: 78 },
    { paramNameKey: 'heat_floor', precision: 0, min: 0, default: 0 },
    { paramNameKey: 'heat_profile', toggle: true, default: 1 },
    { paramNameKey: 'heat_imbalance', toggle: true, default: 1 }
  ],
  GUPPY: [
    ...[3, 5, 8, 10, 12, 15].map((value, index) => ({
      paramNameKey: `Trader EMA ${index + 1}`, precision: 0, min: 1, max: 1440, default: value
    })),
    ...[30, 35, 40, 45, 50, 60].map((value, index) => ({
      paramNameKey: `Investor EMA ${index + 1}`, precision: 0, min: 1, max: 1440, default: value
    })),
    { paramNameKey: 'Anchor timeframe (0 = off)', precision: 0, min: 0, max: 1440, default: 0 },
    { paramNameKey: 'Alert lookback', precision: 0, min: 0, max: 10000, default: 6 },
    { paramNameKey: 'Trend-break arrows', toggle: true, default: 1 },
    { paramNameKey: 'Swing arrows', toggle: true, default: 1 },
    { paramNameKey: 'Require fast and slow alignment', toggle: true, default: 0 },
    { paramNameKey: 'Re-arm swings on candle colour changes', toggle: true, default: 0 },
    { paramNameKey: 'Filter signals with the 200 EMA', toggle: true, default: 0 }
  ],
  MTM: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 12 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 6 }
  ],
  MA: [
    { paramNameKey: 'MA1', precision: 0, min: 1, styleKey: 'lines[0].color' },
    { paramNameKey: 'MA2', precision: 0, min: 1, styleKey: 'lines[1].color' },
    { paramNameKey: 'MA3', precision: 0, min: 1, styleKey: 'lines[2].color' },
    { paramNameKey: 'MA4', precision: 0, min: 1, styleKey: 'lines[3].color' },
    { paramNameKey: 'MA5', precision: 0, min: 1, styleKey: 'lines[4].color' },
  ],
  MACD: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 12 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 26 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 9 }
  ],
  OBV: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 30 }
  ],
  PVT: [],
  PSY: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 12 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 6 }
  ],
  ROC: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 12 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 6 }
  ],
  RSI: [
    { paramNameKey: 'RSI1', precision: 0, min: 1, styleKey: 'lines[0].color' },
    { paramNameKey: 'RSI2', precision: 0, min: 1, styleKey: 'lines[1].color' },
    { paramNameKey: 'RSI3', precision: 0, min: 1, styleKey: 'lines[2].color' },
    { paramNameKey: 'RSI4', precision: 0, min: 1, styleKey: 'lines[3].color' },
    { paramNameKey: 'RSI5', precision: 0, min: 1, styleKey: 'lines[4].color' }
  ],
  RSI_DIV: [
    { paramNameKey: 'stoch_rsi_length_rsi', precision: 0, min: 2, max: 200, default: 14 },
    { paramNameKey: 'cvd_opt0', precision: 0, min: 1, max: 12, default: 3 },
    { paramNameKey: 'cvd_opt1', precision: 0, min: 2, max: 500, default: 60 },
    { paramNameKey: 'cvd_opt2', toggle: true, default: 1 },
    { paramNameKey: 'cvd_opt3', toggle: true, default: 1 },
    { paramNameKey: 'rsi_price', toggle: true, default: 1 },
    { paramNameKey: 'rsi_pane', toggle: true, default: 1 },
    { paramNameKey: 'rsi_match', toggle: true, default: 1 },
    { paramNameKey: 'rsi_alert', toggle: true, default: 0 },
    { paramNameKey: 'rsi_both', toggle: true, default: 0 }
  ],
  CVD: [
    { paramNameKey: 'cvd_reset', default: 'auto', options: [
      { value: 'auto', label: 'cvd_auto' },
      { value: 'daily', label: 'cvd_daily' },
      { value: 'weekly', label: 'cvd_weekly' },
      { value: 'continuous', label: 'cvd_continuous' }
    ] },
    { paramNameKey: 'cvd_opt0', precision: 0, min: 1, max: 12, default: 3 },
    { paramNameKey: 'cvd_opt1', precision: 0, min: 2, max: 500, default: 60 },
    { paramNameKey: 'cvd_opt2', toggle: true, default: 1 },
    { paramNameKey: 'cvd_opt3', toggle: true, default: 1 },
    { paramNameKey: 'cvd_opt4', toggle: true, default: 1 },
    { paramNameKey: 'cvd_opt5', toggle: true, default: 1 },
    { paramNameKey: 'cvd_opt6', toggle: true, default: 1 },
    { paramNameKey: 'cvd_opt7', toggle: true, default: 0 },
    { paramNameKey: 'cvd_opt8', toggle: true, default: 0 }
  ],
  STOCH_RSI: [
    { paramNameKey: 'K', precision: 0, min: 1, default: 3 },
    { paramNameKey: 'D', precision: 0, min: 1, default: 3 },
    { paramNameKey: 'stoch_rsi_length_rsi', precision: 0, min: 1, default: 14 },
    { paramNameKey: 'stoch_rsi_length_stoch', precision: 0, min: 1, default: 14 },
    {
      paramNameKey: 'stoch_rsi_source',
      default: 'close',
      options: [
        { value: 'close', label: 'stoch_rsi_close' },
        { value: 'open', label: 'stoch_rsi_open' },
        { value: 'high', label: 'stoch_rsi_high' },
        { value: 'low', label: 'stoch_rsi_low' },
        { value: 'hl2', label: 'HL2' },
        { value: 'hlc3', label: 'HLC3' },
        { value: 'ohlc4', label: 'OHLC4' },
        { value: 'hlcc4', label: 'HLCC4' }
      ]
    }
  ],
  SMA: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 12 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 2 }
  ],
  KDJ: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 9 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 3 },
    { paramNameKey: 'params_3', precision: 0, min: 1, default: 3 }
  ],
  SAR: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 2 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 2 },
    { paramNameKey: 'params_3', precision: 0, min: 1, default: 20 }
  ],
  TRIX: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 12 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 9 }
  ],
  VOL: [
    { paramNameKey: 'MA1', precision: 0, min: 1, styleKey: 'lines[0].color' },
    { paramNameKey: 'MA2', precision: 0, min: 1, styleKey: 'lines[1].color' },
    { paramNameKey: 'MA3', precision: 0, min: 1, styleKey: 'lines[2].color' },
    { paramNameKey: 'MA4', precision: 0, min: 1, styleKey: 'lines[3].color' },
    { paramNameKey: 'MA5', precision: 0, min: 1, styleKey: 'lines[4].color' },
  ],
  VR: [
    { paramNameKey: 'params_1', precision: 0, min: 1, default: 26 },
    { paramNameKey: 'params_2', precision: 0, min: 1, default: 6 }
  ],
  WR: [
    { paramNameKey: 'WR1', precision: 0, min: 1, styleKey: 'lines[0].color' },
    { paramNameKey: 'WR2', precision: 0, min: 1, styleKey: 'lines[1].color' },
    { paramNameKey: 'WR3', precision: 0, min: 1, styleKey: 'lines[2].color' },
    { paramNameKey: 'WR4', precision: 0, min: 1, styleKey: 'lines[3].color' },
    { paramNameKey: 'WR5', precision: 0, min: 1, styleKey: 'lines[4].color' },
  ]
}
