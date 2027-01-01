export type Placement = { x: number; y: number; angle: number }

// Bind an optional position file to the exact diagram without including image bytes.
export async function diagramId(file: File) {
  if (!crypto.subtle) return ''
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export function parseLayout(
  json: string,
  diagram: string,
  cameras: string[],
): Record<string, Placement> {
  const file = JSON.parse(json)
  if (
    !diagram ||
    file?.version !== 1 ||
    file.diagram !== diagram ||
    !file.positions ||
    typeof file.positions !== 'object' ||
    Array.isArray(file.positions)
  )
    throw Error()
  const ids = Object.keys(file.positions)
  if (!ids.length || ids.length > cameras.length) throw Error()
  const allowed = new Set(cameras)
  return Object.fromEntries(
    ids.map((id) => {
      const { x, y, angle } = file.positions[id]
      if (
        !allowed.has(id) ||
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < 0 ||
        x > 1 ||
        y < 0 ||
        y > 1 ||
        !Number.isInteger(angle) ||
        angle < 0 ||
        angle > 359
      )
        throw Error()
      return [id, { x, y, angle }]
    }),
  )
}
