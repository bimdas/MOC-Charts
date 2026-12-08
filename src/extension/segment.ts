/**
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { Coordinate, OverlayTemplate } from 'klinecharts'
import { defaultTrendLineExtendData, getLastLineSettings, getLineStyles, TrendLineExtendData } from './lineSettings'

/**
 * Extend a ray from anchor `from` through `through` until it hits the bounding box edges.
 */
function getRayIntersection(from: Coordinate, through: Coordinate, width: number, height: number): Coordinate {
  const dx = through.x - from.x
  const dy = through.y - from.y

  if (Math.abs(dx) < 1e-6) {
    return {
      x: through.x,
      y: dy > 0 ? height : 0
    }
  }

  if (Math.abs(dy) < 1e-6) {
    return {
      x: dx > 0 ? width : 0,
      y: through.y
    }
  }

  const slope = dy / dx
  const intercept = from.y - slope * from.x

  // Targets based on direction
  const targetX = dx > 0 ? width : 0
  const yAtTargetX = slope * targetX + intercept

  if (yAtTargetX >= 0 && yAtTargetX <= height) {
    return { x: targetX, y: yAtTargetX }
  }

  const targetY = dy > 0 ? height : 0
  const xAtTargetY = (targetY - intercept) / slope
  return { x: xAtTargetY, y: targetY }
}

const segment: OverlayTemplate<any> = {
  name: 'segment',
  totalStep: 3,
  needDefaultPointFigure: true,
  needDefaultXAxisFigure: true,
  needDefaultYAxisFigure: true,
  styles: {
    point: {
      color: '#ffffff',
      borderColor: '#2962FF',
      borderSize: 3,
      radius: 7,
      activeColor: '#ffffff',
      activeBorderColor: '#2962FF',
      activeBorderSize: 5,
      activeRadius: 9
    }
  },
  createPointFigures: ({ coordinates, overlay, bounding }) => {
    if (coordinates.length === 2 && coordinates[0] && coordinates[1]) {
      const extendData: TrendLineExtendData = overlay.extendData ?? getLastLineSettings('segment') ?? defaultTrendLineExtendData
      const style = getLineStyles({ ...defaultTrendLineExtendData, ...extendData }).line
      const lineStyles = { ...style, ...overlay.styles?.line }

      let startCoord: Coordinate = { x: coordinates[0].x, y: coordinates[0].y }
      let endCoord: Coordinate = { x: coordinates[1].x, y: coordinates[1].y }

      const width = bounding?.width ?? 2000
      const height = bounding?.height ?? 2000

      if (extendData.extendLeft) {
        // Extend from coordinates[1] through coordinates[0]
        startCoord = getRayIntersection(coordinates[1], coordinates[0], width, height)
      }

      if (extendData.extendRight) {
        // Extend from coordinates[0] through coordinates[1]
        endCoord = getRayIntersection(coordinates[0], coordinates[1], width, height)
      }

      return [
        {
          type: 'line',
          attrs: { coordinates: [startCoord, endCoord] },
          styles: lineStyles
        }
      ]
    }
    return []
  }
}

export default segment
