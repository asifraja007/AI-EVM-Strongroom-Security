import type { Point } from '../../types/domain'
export function normalized(x: number, y: number): Point {
  return [x, y].map((t) => Math.max(0, Math.min(1, t))) as Point
}
const cross = (a: Point, b: Point, c: Point) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
export function valid(points: Point[]) {
  const n = points.length
  if (n < 3 || points.some((p) => p.some((x) => !Number.isFinite(x) || x < 0 || x > 1))) return false
  let area = 0
  for (let i = 0; i < n; i++) {
    const a = points[i],
      b = points[(i + 1) % n]
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.002) return false
    area += a[0] * b[1] - a[1] * b[0]
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue
      const c = points[j],
        d = points[(j + 1) % n]
      if (
        cross(a, b, c) * cross(a, b, d) <= 0 &&
        cross(c, d, a) * cross(c, d, b) <= 0 &&
        [0, 1].every(
          (k) =>
            Math.max(a[k], b[k]) >= Math.min(c[k], d[k]) &&
            Math.max(c[k], d[k]) >= Math.min(a[k], b[k]),
        )
      )
        return false
    }
  }
  return Math.abs(area) > 0.001
}

export function validBoundary(points: Point[], kind = 'Polygon') {
  return kind === 'Line'
    ? points.length === 2 &&
        points.every((p) => p.every((v) => Number.isFinite(v) && v >= 0 && v <= 1)) &&
        Math.hypot(points[0][0] - points[1][0], points[0][1] - points[1][1]) >= 0.002
    : points.length <= 64 && valid(points)
}
export function testPath(points: Point[], path: Point[], kind = 'Polygon') {
  if (!validBoundary(points, kind) || path.length < 2)
    return 'Select a start and end point on the image.'
  const [a, b] = path
  if (kind === 'Line') {
    const [c, d] = points
    if (cross(c, d, a) * cross(c, d, b) >= 0 || cross(a, b, c) * cross(a, b, d) > 0)
      return 'No crossing'
    return cross(c, d, b) > 0 ? 'Entry' : 'Exit'
  }
  const inside = (p: Point) =>
    points.reduce((result, c, i) => {
      const d = points[(i + 1) % points.length]
      return c[1] > p[1] !== d[1] > p[1] && cross(c, d, p) > 0 === d[1] > c[1] ? !result : result
    }, false)
  if (inside(a) !== inside(b)) return inside(b) ? 'Entry' : 'Exit'
  if (
    !inside(a) &&
    points.some((c, i) => {
      const d = points[(i + 1) % points.length]
      return cross(c, d, a) * cross(c, d, b) < 0 && cross(a, b, c) * cross(a, b, d) < 0
    })
  )
    return 'Entry and exit'
  return 'No crossing'
}
