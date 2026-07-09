import { primitives, transforms, booleans } from '@jscad/modeling'
import type Geom3 from '@jscad/modeling/src/geometries/geom3/type'
import type { KitSettings, PlacedGear } from './types'

const { cylinder } = primitives
const { union } = booleans
const { translate } = transforms

/**
 * Tiny vertical pin that plugs into a hole on the driver gear face.
 * Grab the pin and turn — no long crank arm.
 */
export const CRANK = {
  /** Distance from gear center to pin axis (mm) */
  offset: 5.5,
  /** Grab pin */
  pinDiameter: 3.2,
  pinHeight: 8,
  /** Stem that presses into the gear face hole */
  stemDiameter: 2.2,
  stemLength: 2,
  /** Small collar between stem and pin */
  collarDiameter: 4.5,
  collarHeight: 1.2,
} as const

/**
 * Printable turn pin for the driver (main) gear.
 * Stem locks into a face hole; the tall pin is what you twist by hand.
 */
export function crankSolid(_kit: KitSettings): Geom3 {
  const c = CRANK

  const stem = translate(
    [0, 0, -c.stemLength / 2],
    cylinder({
      radius: c.stemDiameter / 2,
      height: c.stemLength,
      segments: 24,
    }),
  )

  const collar = translate(
    [0, 0, c.collarHeight / 2],
    cylinder({
      radius: c.collarDiameter / 2,
      height: c.collarHeight,
      segments: 32,
    }),
  )

  const pin = translate(
    [0, 0, c.collarHeight + c.pinHeight / 2],
    cylinder({
      radius: c.pinDiameter / 2,
      height: c.pinHeight,
      segments: 32,
    }),
  )

  return union(stem, collar, pin) as Geom3
}

/** Longer driver pin so the turn pin clears the gear face */
export function driverPinSolid(kit: KitSettings): Geom3 {
  const pegH = kit.plateThickness + 0.8
  const collarH = 1.5
  const shaftH = kit.axleHeight + 4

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

/** Face-hole position for the turn pin (local XY on the driver gear) */
export function crankPegPositions(): [number, number][] {
  return [[CRANK.offset, 0]]
}

/** World position of the turn pin on a rotating gear */
export function crankPinTip(
  gear: PlacedGear,
  angle: number,
): { x: number; y: number } {
  return {
    x: gear.x + Math.cos(angle) * CRANK.offset,
    y: gear.y + Math.sin(angle) * CRANK.offset,
  }
}
