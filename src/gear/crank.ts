import { booleans, primitives, transforms } from '@jscad/modeling'
import type Geom3 from '@jscad/modeling/src/geometries/geom3/type'
import { embossedText } from './gearLabel'
import type { KitSettings, PlacedGear } from './types'

const { cylinder, cuboid } = primitives
const { subtract, union } = booleans
const { translate } = transforms

/** Crank geometry tuned for kid hands + P1S PLA */
export const CRANK = {
  /** Hub outer diameter (mm) */
  hubDiameter: 18,
  hubHeight: 4,
  /** Arm length from hub center to handle center (mm) */
  armLength: 28,
  armWidth: 9,
  armThickness: 4,
  /** Vertical handle */
  handleDiameter: 10,
  handleHeight: 18,
  /** Pegs that lock into the driver gear face */
  pegDiameter: 2.6,
  pegLength: 2.2,
  pegRadius: 5.5,
} as const

/**
 * Printable crank for the driver (main) gear.
 * Hub slides onto the axle; two pegs lock into the gear face so turning
 * the handle turns the whole train.
 */
export function crankSolid(kit: KitSettings): Geom3 {
  const c = CRANK
  const boreR = kit.axleDiameter / 2 + 0.15 // slip fit on Ø5 shaft

  let hub = cylinder({
    radius: c.hubDiameter / 2,
    height: c.hubHeight,
    segments: 48,
  })
  hub = translate([0, 0, c.hubHeight / 2], hub) as Geom3

  const bore = translate(
    [0, 0, c.hubHeight / 2],
    cylinder({
      radius: boreR,
      height: c.hubHeight + 2,
      segments: 48,
    }),
  )
  hub = subtract(hub, bore) as Geom3

  // Locking pegs under the hub (into gear face)
  const peg = (angle: number) =>
    translate(
      [
        Math.cos(angle) * c.pegRadius,
        Math.sin(angle) * c.pegRadius,
        -c.pegLength / 2,
      ],
      cylinder({
        radius: c.pegDiameter / 2,
        height: c.pegLength,
        segments: 24,
      }),
    )

  const pegs = union(peg(0), peg(Math.PI)) as Geom3

  // Arm from hub rim toward handle
  const armLen = c.armLength - c.hubDiameter / 4
  const arm = translate(
    [c.hubDiameter / 4 + armLen / 2, 0, c.armThickness / 2],
    cuboid({ size: [armLen, c.armWidth, c.armThickness] }),
  )

  // Handle post + rounded knob
  const handleX = c.armLength
  const post = translate(
    [handleX, 0, c.handleHeight / 2],
    cylinder({
      radius: c.handleDiameter / 2 - 1,
      height: c.handleHeight,
      segments: 32,
    }),
  )
  const knob = translate(
    [handleX, 0, c.handleHeight + 3],
    cylinder({
      radius: c.handleDiameter / 2,
      height: 6,
      segments: 32,
    }),
  )

  let crank = union(hub, pegs, arm, post, knob) as Geom3

  const label = embossedText(['MANIVELLE'], {
    height: 2.2,
    stroke: 0.35,
    depth: 0.45,
  })
  if (label) {
    crank = union(
      crank,
      translate([c.armLength * 0.45, 0, c.armThickness], label),
    ) as Geom3
  }

  return crank
}

/** Longer driver pin so the crank can sit above the gear */
export function driverPinSolid(kit: KitSettings): Geom3 {
  const pegH = kit.plateThickness + 0.8
  const collarH = 1.5
  // Extra length: gear thickness + crank hub + a little tip
  const shaftH = kit.axleHeight + 6

  const peg = translate(
    [0, 0, pegH / 2],
    cylinder({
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

/** Crank peg hole positions on the driver gear face (local XY) */
export function crankPegPositions(): [number, number][] {
  const r = CRANK.pegRadius
  return [
    [r, 0],
    [-r, 0],
  ]
}

export function crankArmTip(
  gear: PlacedGear,
  angle: number,
): { x: number; y: number } {
  return {
    x: gear.x + Math.cos(angle) * CRANK.armLength,
    y: gear.y + Math.sin(angle) * CRANK.armLength,
  }
}
