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
