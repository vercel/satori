import { it, describe, expect } from 'vitest'
import { buildLongShadows } from '../src/geometry/long-shadow.js'
import { flatten, parsePath, type Point } from '../src/geometry/path.js'

// The winding number of a point under path data: what the nonzero fill rule
// fills (non-zero) or not.
function winding(d: string, [x, y]: Point) {
  let total = 0
  for (const polygon of flatten(parsePath(d), 0.1)) {
    for (let i = 0; i < polygon.length; i++) {
      const [x1, y1] = polygon[i]
      const [x2, y2] = polygon[(i + 1) % polygon.length]
      if (y1 <= y && y2 > y && (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1) > 0)
        total++
      else if (
        y1 > y &&
        y2 <= y &&
        (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1) < 0
      )
        total--
    }
  }
  return total
}

describe('long shadow geometry', () => {
  // A square ring, like the counter of an "o": an outer contour and a hole,
  // wound either way.
  const ring = [
    'M0 0L100 0L100 100L0 100Z M20 20L20 80L80 80L80 20Z',
    'M0 0L0 100L100 100L100 0Z M20 20L80 20L80 80L20 80Z',
  ]

  for (const outline of ring) {
    it(`should keep holes the sweep doesn't reach (${outline.slice(
      0,
      12
    )}…)`, () => {
      const svg = buildLongShadows(
        outline,
        [{ length: 12, angle: 90, color: 'red', fade: false }],
        't'
      )
      const d = svg.match(/ d="([^"]+)"/)![1]
      expect(winding(d, [50, 50])).toBe(0) // the hole, beyond the sweep's reach
      expect(winding(d, [50, 25])).not.toBe(0) // the hole's top, swept over
      expect(winding(d, [10, 50])).not.toBe(0) // the ring
      expect(winding(d, [50, 108])).not.toBe(0) // below the ring, the shadow
      expect(winding(d, [50, 115])).toBe(0) // beyond the shadow
      expect(winding(d, [-5, 50])).toBe(0) // outside
    })
  }
})
