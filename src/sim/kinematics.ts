import type { PlacedGear, GearSpec, KitSettings } from '../gear/types'
import { createGearSpec } from '../gear/gearProfile'
import {
  findMeshHole,
  holePosition,
  occupiedKeys,
} from '../gear/grid'

function withHole(
  spec: GearSpec,
  hole: { col: number; row: number; x: number; y: number },
  extras: Partial<PlacedGear> = {},
): PlacedGear {
  return {
    ...spec,
    x: hole.x,
    y: hole.y,
    gridCol: hole.col,
    gridRow: hole.row,
    angle: extras.angle ?? 0,
    parentId: extras.parentId ?? null,
    connectionAngle: extras.connectionAngle ?? 0,
  }
}

/** Mesh phase angle for a child given parent rotation & connection angle */
function meshAngle(
  parent: PlacedGear,
  childTeeth: number,
  connectionAngle: number,
): number {
  const ratio = -parent.teeth / childTeeth
  const meshOffset = Math.PI / childTeeth
  return parent.angle * ratio + connectionAngle * (1 - ratio) + meshOffset
}

export function placeDriver(
  spec: GearSpec,
  kit: KitSettings,
  col?: number,
  row?: number,
): PlacedGear {
  const c = col ?? Math.floor((kit.gridCols - 1) / 2)
  const r = row ?? Math.floor((kit.gridRows - 1) / 2)
  const pos = holePosition(c, r, kit)
  return withHole(spec, { col: c, row: r, ...pos })
}

export function placeMeshing(
  parent: PlacedGear,
  childSpec: GearSpec,
  preferredAngle: number,
  kit: KitSettings,
  occupied: Set<string>,
): PlacedGear {
  const hole = findMeshHole(
    parent,
    childSpec.teeth,
    preferredAngle,
    kit,
    occupied,
  )
  const connectionAngle = Math.atan2(hole.y - parent.y, hole.x - parent.x)
  return withHole(childSpec, hole, {
    parentId: parent.id,
    connectionAngle,
    angle: meshAngle(parent, childSpec.teeth, connectionAngle),
  })
}

/** Recompute rotations only — positions stay on their grid holes */
export function updateKinematics(
  gears: PlacedGear[],
  driverAngle: number,
): PlacedGear[] {
  const byId = new Map(gears.map((g) => [g.id, { ...g }]))
  const drivers = gears.filter((g) => g.parentId === null)
  const queue: string[] = []

  for (const d of drivers) {
    const g = byId.get(d.id)!
    g.angle = driverAngle
    queue.push(d.id)
  }

  while (queue.length) {
    const pid = queue.shift()!
    const parent = byId.get(pid)!
    for (const child of gears.filter((g) => g.parentId === pid)) {
      const updated = byId.get(child.id)!
      updated.angle = meshAngle(
        parent,
        child.teeth,
        child.connectionAngle,
      )
      queue.push(child.id)
    }
  }

  return gears.map((g) => byId.get(g.id)!)
}

export function speedRatio(gears: PlacedGear[]): number {
  if (gears.length < 2) return 1
  const driver = gears.find((g) => g.parentId === null)
  if (!driver) return 1
  let ratio = 1
  let current = driver
  const visited = new Set<string>([driver.id])
  while (true) {
    const child = gears.find(
      (g) => g.parentId === current.id && !visited.has(g.id),
    )
    if (!child) break
    ratio *= -current.teeth / child.teeth
    visited.add(child.id)
    current = child
  }
  return ratio
}

export function rebuildChain(
  gears: PlacedGear[],
  kit: KitSettings,
): PlacedGear[] {
  if (gears.length === 0) return gears
  const rebuilt: PlacedGear[] = []
  const first = gears[0]
  rebuilt.push(
    placeDriver(first, kit, first.gridCol, first.gridRow),
  )
  // Preserve driver id/color
  rebuilt[0] = { ...rebuilt[0], id: first.id, color: first.color }

  for (let i = 1; i < gears.length; i++) {
    const parent = rebuilt[i - 1]
    const occupied = occupiedKeys(rebuilt)
    const placed = placeMeshing(
      parent,
      gears[i],
      gears[i].connectionAngle,
      kit,
      occupied,
    )
    rebuilt.push({
      ...placed,
      id: gears[i].id,
      color: gears[i].color,
    })
  }
  return rebuilt
}

export function createDefaultTrain(
  teethList: number[],
  kit: KitSettings,
): PlacedGear[] {
  if (teethList.length === 0) return []
  const gears: PlacedGear[] = []
  const first = createGearSpec(teethList[0], {}, crypto.randomUUID(), 0)
  gears.push(placeDriver(first, kit))

  for (let i = 1; i < teethList.length; i++) {
    const spec = createGearSpec(
      teethList[i],
      { module: first.module },
      crypto.randomUUID(),
      i,
    )
    const parent = gears[i - 1]
    gears.push(
      placeMeshing(parent, spec, 0, kit, occupiedKeys(gears)),
    )
  }
  return gears
}

export function addGearToTrain(
  gears: PlacedGear[],
  teeth: number,
  kit: KitSettings,
  connectionAngle = 0,
): PlacedGear[] {
  if (gears.length === 0) {
    return createDefaultTrain([teeth], kit)
  }
  const last = gears[gears.length - 1]
  const spec = createGearSpec(
    teeth,
    {
      module: last.module,
      thickness: last.thickness,
      boreDiameter: last.boreDiameter,
      pressureAngleDeg: last.pressureAngleDeg,
      clearance: last.clearance,
    },
    crypto.randomUUID(),
    gears.length,
  )
  return [
    ...gears,
    placeMeshing(last, spec, connectionAngle, kit, occupiedKeys(gears)),
  ]
}

export function removeLastGear(gears: PlacedGear[]): PlacedGear[] {
  if (gears.length <= 1) return gears
  return gears.slice(0, -1)
}

export function setTeethAt(
  gears: PlacedGear[],
  index: number,
  teeth: number,
  kit: KitSettings,
): PlacedGear[] {
  if (index < 0 || index >= gears.length) return gears
  const clamped = Math.max(12, Math.min(60, Math.round(teeth)))
  // Prefer even sum of teeth so center distance hits grid (with pitch=module)
  const updated = gears.map((g, i) => {
    if (i !== index) return g
    const spec = createGearSpec(
      clamped,
      {
        module: g.module,
        thickness: g.thickness,
        boreDiameter: g.boreDiameter,
        pressureAngleDeg: g.pressureAngleDeg,
        clearance: g.clearance,
      },
      g.id,
      i,
    )
    return { ...g, ...spec, color: g.color }
  })
  return rebuildChain(updated, kit)
}

export function setConnectionAngleAt(
  gears: PlacedGear[],
  index: number,
  connectionAngle: number,
  kit: KitSettings,
): PlacedGear[] {
  if (index <= 0 || index >= gears.length) return gears
  const updated = gears.map((g, i) =>
    i === index ? { ...g, connectionAngle } : g,
  )
  return rebuildChain(updated, kit)
}

/**
 * Keep gears 0..keepThrough on their current holes; re-place children after.
 * Unlike rebuildChain, does NOT re-snap the kept gears via findMeshHole.
 */
function rebuildChildrenAfter(
  gears: PlacedGear[],
  keepThrough: number,
  kit: KitSettings,
): PlacedGear[] {
  if (gears.length === 0) return gears
  const rebuilt: PlacedGear[] = []

  for (let i = 0; i <= keepThrough && i < gears.length; i++) {
    const g = gears[i]
    const pos = holePosition(g.gridCol, g.gridRow, kit)
    const connectionAngle =
      i === 0
        ? 0
        : Math.atan2(pos.y - rebuilt[i - 1].y, pos.x - rebuilt[i - 1].x)
    rebuilt.push({
      ...g,
      x: pos.x,
      y: pos.y,
      parentId: i === 0 ? null : rebuilt[i - 1].id,
      connectionAngle,
      angle:
        i === 0
          ? g.angle
          : meshAngle(rebuilt[i - 1], g.teeth, connectionAngle),
    })
  }

  for (let i = keepThrough + 1; i < gears.length; i++) {
    const parent = rebuilt[i - 1]
    const placed = placeMeshing(
      parent,
      gears[i],
      gears[i].connectionAngle,
      kit,
      occupiedKeys(rebuilt),
    )
    rebuilt.push({
      ...placed,
      id: gears[i].id,
      color: gears[i].color,
    })
  }

  return rebuilt
}

/** Move a gear onto a hole; honor the chosen pin — don't snap back to ideal mesh. */
export function moveGearToHole(
  gears: PlacedGear[],
  index: number,
  col: number,
  row: number,
  kit: KitSettings,
): PlacedGear[] {
  if (index < 0 || index >= gears.length) return gears

  const self = `${gears[index].gridCol},${gears[index].gridRow}`
  const key = `${col},${row}`
  if (key === self) return gears

  // Another gear already on that hole
  if (occupiedKeys(gears).has(key)) return gears

  const pos = holePosition(col, row, kit)
  const moved = gears.map((g, i) => {
    if (i !== index) return g
    const connectionAngle =
      i === 0 || !gears[i - 1]
        ? 0
        : Math.atan2(pos.y - gears[i - 1].y, pos.x - gears[i - 1].x)
    return {
      ...g,
      gridCol: col,
      gridRow: row,
      x: pos.x,
      y: pos.y,
      connectionAngle,
    }
  })

  return rebuildChildrenAfter(moved, index, kit)
}
