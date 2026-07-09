import type { KitSettings, PlacedGear } from './types'

export interface GridHole {
  col: number
  row: number
  x: number
  y: number
}

/** Plate outer size including margins around the hole grid */
export function plateSize(kit: KitSettings) {
  const gridW = (kit.gridCols - 1) * kit.gridPitch
  const gridH = (kit.gridRows - 1) * kit.gridPitch
  return {
    width: gridW + 2 * kit.plateMargin,
    depth: gridH + 2 * kit.plateMargin,
    gridW,
    gridH,
  }
}

export function plateBoundsFromKit(kit: KitSettings) {
  const { width, depth } = plateSize(kit)
  return {
    minX: -width / 2,
    minY: -depth / 2,
    maxX: width / 2,
    maxY: depth / 2,
    width,
    depth,
  }
}

/** Convert grid indices to mm (origin = plate center = middle hole) */
export function holePosition(
  col: number,
  row: number,
  kit: KitSettings,
): { x: number; y: number } {
  const originCol = (kit.gridCols - 1) / 2
  const originRow = (kit.gridRows - 1) / 2
  return {
    x: (col - originCol) * kit.gridPitch,
    y: (row - originRow) * kit.gridPitch,
  }
}

export function allHoles(kit: KitSettings): GridHole[] {
  const holes: GridHole[] = []
  for (let row = 0; row < kit.gridRows; row++) {
    for (let col = 0; col < kit.gridCols; col++) {
      const { x, y } = holePosition(col, row, kit)
      holes.push({ col, row, x, y })
    }
  }
  return holes
}

export function nearestHole(
  x: number,
  y: number,
  kit: KitSettings,
): GridHole {
  const originCol = (kit.gridCols - 1) / 2
  const originRow = (kit.gridRows - 1) / 2
  const col = Math.round(x / kit.gridPitch + originCol)
  const row = Math.round(y / kit.gridPitch + originRow)
  const c = Math.max(0, Math.min(kit.gridCols - 1, col))
  const r = Math.max(0, Math.min(kit.gridRows - 1, row))
  const pos = holePosition(c, r, kit)
  return { col: c, row: r, ...pos }
}

/**
 * Ideal meshing distance for two spur gears (mm).
 * With layout pitch = module, this lands on a hole when (z1+z2) is even.
 */
export function idealCenterDistance(
  teethA: number,
  teethB: number,
  module: number,
): number {
  return (module * (teethA + teethB)) / 2
}

/**
 * Plate hole pitch: multiple of the module, large enough that holes don't overlap.
 * Only used when the physical plate is included.
 */
export function gridPitchFor(
  module: number,
  holeDiameter: number,
  wallMm = 1.2,
): number {
  const minPitch = holeDiameter + wallMm
  const n = Math.max(1, Math.ceil(minPitch / module - 1e-9))
  return Number((n * module).toFixed(4))
}

/**
 * Kit used for placing gears.
 * Without a plate: fine virtual grid at module pitch (exact mesh).
 * With a plate: real hole grid (coarser, printable).
 */
export function layoutKit(kit: KitSettings, module: number): KitSettings {
  if (kit.includePlate) {
    return {
      ...kit,
      gridPitch: gridPitchFor(module, kit.holeDiameter),
    }
  }
  // Virtual breadboard at module spacing — plenty of room for the train
  return {
    ...kit,
    gridPitch: module,
    gridCols: 61,
    gridRows: 41,
  }
}

/**
 * Find a grid hole near the ideal mesh distance from a parent hole,
 * preferring the given connection angle.
 * Never places closer than ideal — that would jam the teeth together.
 */
export function findMeshHole(
  parent: Pick<PlacedGear, 'x' | 'y' | 'teeth' | 'module' | 'gridCol' | 'gridRow'>,
  childTeeth: number,
  preferredAngle: number,
  kit: KitSettings,
  occupied: Set<string>,
): GridHole {
  const ideal = idealCenterDistance(parent.teeth, childTeeth, parent.module)
  const pitch = kit.gridPitch
  // Allow a little overshoot (looser mesh), never undershoot
  const maxOver = pitch * 0.55 + 0.01
  const minDist = ideal - 0.05

  let best: GridHole | null = null
  let bestScore = Infinity

  for (let row = 0; row < kit.gridRows; row++) {
    for (let col = 0; col < kit.gridCols; col++) {
      const key = `${col},${row}`
      if (occupied.has(key)) continue
      if (col === parent.gridCol && row === parent.gridRow) continue

      const pos = holePosition(col, row, kit)
      const dist = Math.hypot(pos.x - parent.x, pos.y - parent.y)
      if (dist < minDist) continue
      const distErr = dist - ideal // ≥ 0 after minDist check
      if (distErr > maxOver) continue

      const ang = Math.atan2(pos.y - parent.y, pos.x - parent.x)
      let angErr = Math.abs(ang - preferredAngle)
      while (angErr > Math.PI) angErr = Math.abs(angErr - 2 * Math.PI)

      const score = distErr * 20 + angErr
      if (score < bestScore) {
        bestScore = score
        best = { col, row, ...pos }
      }
    }
  }

  if (best) return best

  // Fallback: nearest hole at or beyond ideal distance along preferred angle
  const idealX = parent.x + Math.cos(preferredAngle) * ideal
  const idealY = parent.y + Math.sin(preferredAngle) * ideal

  let fallback: GridHole | null = null
  let fallbackScore = Infinity
  for (const h of allHoles(kit)) {
    const key = `${h.col},${h.row}`
    if (occupied.has(key)) continue
    if (h.col === parent.gridCol && h.row === parent.gridRow) continue
    const dist = Math.hypot(h.x - parent.x, h.y - parent.y)
    if (dist < minDist) continue
    const toIdeal = Math.hypot(h.x - idealX, h.y - idealY)
    const score = toIdeal + Math.max(0, dist - ideal) * 0.5
    if (score < fallbackScore) {
      fallbackScore = score
      fallback = h
    }
  }
  if (fallback) return fallback

  // Last resort: nearest free hole (may be tight — better than nothing)
  return nearestHole(idealX, idealY, kit)
}

export function occupiedKeys(gears: PlacedGear[]): Set<string> {
  return new Set(gears.map((g) => `${g.gridCol},${g.gridRow}`))
}

/** Sync grid pitch with module + hole size so meshing hits holes without overlap */
export function kitForModule(kit: KitSettings, module: number): KitSettings {
  return {
    ...kit,
    gridPitch: gridPitchFor(module, kit.holeDiameter),
  }
}
