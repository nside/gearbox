import { booleans, extrusions, primitives, transforms } from '@jscad/modeling'
import type Geom3 from '@jscad/modeling/src/geometries/geom3/type'
import { CRANK } from './crank'
import { gearLabelSolid, embossedText } from './gearLabel'
import { gearOutlinePoints } from './gearProfile'
import { plateBoundsFromKit, plateSize } from './grid'
import type { GearSpec, KitSettings, PlacedGear } from './types'

const { polygon, cylinder, cuboid } = primitives
const { extrudeLinear } = extrusions
const { subtract, union } = booleans
const { translate } = transforms

export function gearSolid(
  spec: GearSpec,
  options: { crankPegs?: boolean } = {},
): Geom3 {
  const points = gearOutlinePoints(
    spec.teeth,
    spec.module,
    spec.pressureAngleDeg,
    spec.clearance,
  )
  const profile = polygon({ points })
  let solid = extrudeLinear({ height: spec.thickness }, profile)

  if (spec.boreDiameter > 0) {
    const bore = cylinder({
      radius: spec.boreDiameter / 2,
      height: spec.thickness + 2,
      segments: 48,
    })
    solid = subtract(solid, translate([0, 0, -1], bore)) as Geom3
  }

  // Holes for the crank locking pegs (driver / main gear only)
  if (options.crankPegs) {
    for (const [px, py] of [
      [CRANK.pegRadius, 0],
      [-CRANK.pegRadius, 0],
    ] as const) {
      solid = subtract(
        solid,
        translate(
          [px, py, spec.thickness / 2],
          cylinder({
            radius: CRANK.pegDiameter / 2 + 0.15,
            height: spec.thickness + 2,
            segments: 24,
          }),
        ),
      ) as Geom3
    }
  }

  const label = gearLabelSolid(spec)
  if (label) {
    solid = union(solid, label) as Geom3
  }

  return solid
}

/**
 * Universal breadboard plate: fixed size, grid of through-holes.
 * Same plate works for any gear layout — drop pins where you need them.
 */
export function plateSolid(kit: KitSettings): Geom3 {
  const { width, depth, gridW, gridH } = plateSize(kit)
  let plate = translate(
    [0, 0, kit.plateThickness / 2],
    cuboid({ size: [width, depth, kit.plateThickness] }),
  ) as Geom3

  const originCol = (kit.gridCols - 1) / 2
  const originRow = (kit.gridRows - 1) / 2
  const holes: Geom3[] = []

  for (let row = 0; row < kit.gridRows; row++) {
    for (let col = 0; col < kit.gridCols; col++) {
      const x = (col - originCol) * kit.gridPitch
      const y = (row - originRow) * kit.gridPitch
      holes.push(
        translate(
          [x, y, kit.plateThickness / 2],
          cylinder({
            radius: kit.holeDiameter / 2,
            height: kit.plateThickness + 2,
            segments: 24,
          }),
        ) as Geom3,
      )
    }
  }

  // Chunk subtracts to avoid huge BSP trees
  const chunk = 40
  for (let i = 0; i < holes.length; i += chunk) {
    const batch = holes.slice(i, i + chunk)
    plate = subtract(plate, ...batch) as Geom3
  }

  // Embossed plate title in the margin (ASCII)
  const title = embossedText(['ATELIER', `PAS ${kit.gridPitch}`], {
    height: Math.min(4.5, kit.plateMargin * 0.45),
    stroke: 0.45,
    depth: 0.5,
    lineSpacing: 1.2,
  })
  if (title) {
    const y = -depth / 2 + kit.plateMargin * 0.45
    plate = union(
      plate,
      translate([0, y, kit.plateThickness], title),
    ) as Geom3
  }

  void gridW
  void gridH

  return plate
}

/**
 * Removable pin: peg that presses into a plate hole + shaft the gear spins on.
 * Printed separately — place one pin per gear wherever you want.
 */
export function pinSolid(kit: KitSettings): Geom3 {
  const pegH = kit.plateThickness + 0.8
  const collarH = 1.5
  const shaftH = kit.axleHeight

  const peg = translate(
    [0, 0, pegH / 2],
    cylinder({
      // Light press-fit into the plate hole
      radius: kit.holeDiameter / 2 - 0.08,
      height: pegH,
      segments: 48,
    }),
  )

  const collar = translate(
    [0, 0, pegH + collarH / 2],
    cylinder({
      radius: kit.pinCollarDiameter / 2,
      height: collarH,
      segments: 48,
    }),
  )

  const shaft = translate(
    [0, 0, pegH + collarH + shaftH / 2],
    cylinder({
      radius: kit.axleDiameter / 2,
      height: shaftH,
      segments: 48,
    }),
  )

  return union(peg, collar, shaft) as Geom3
}

/** Several pins laid out for one print bed */
export function pinsSolid(count: number, kit: KitSettings): Geom3 {
  const n = Math.max(1, count)
  const spacing = kit.pinCollarDiameter + 3
  const pins = Array.from({ length: n }, (_, i) =>
    translate([i * spacing, 0, 0], pinSolid(kit)),
  )
  return (n === 1 ? pins[0] : union(...pins)) as Geom3
}

/** @deprecated use plateBoundsFromKit — kept for call sites that pass gears */
export function plateBounds(_gears: PlacedGear[], kit: KitSettings | number) {
  if (typeof kit === 'number') {
    // legacy signature (gears, margin) — approximate
    return {
      minX: -60,
      minY: -40,
      maxX: 60,
      maxY: 40,
      width: 120,
      depth: 80,
    }
  }
  return plateBoundsFromKit(kit)
}

export { plateBoundsFromKit }
