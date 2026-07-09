import { plateSize } from '../gear/grid'
import type { KitSettings, PlacedGear } from '../gear/types'

export function fmtMm(n: number, digits = 1): string {
  const d =
    Number.isInteger(n) || Math.abs(n - Math.round(n)) < 1e-6 ? 0 : digits
  return `${n.toFixed(d)} mm`
}

export function centerDistance(a: PlacedGear, b: PlacedGear): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

export function idealCenterDistance(a: PlacedGear, b: PlacedGear): number {
  return a.pitchRadius + b.pitchRadius
}

export interface GearMeasurements {
  teeth: number
  module: number
  pitchDiameter: number
  tipDiameter: number
  rootDiameter: number
  thickness: number
  boreDiameter: number
  axleClearance: number
  gridCol: number
  gridRow: number
}

export function measureGear(
  g: PlacedGear,
  axleDiameter: number,
): GearMeasurements {
  return {
    teeth: g.teeth,
    module: g.module,
    pitchDiameter: g.pitchRadius * 2,
    tipDiameter: g.tipRadius * 2,
    rootDiameter: g.rootRadius * 2,
    thickness: g.thickness,
    boreDiameter: g.boreDiameter,
    axleClearance: g.boreDiameter - axleDiameter,
    gridCol: g.gridCol,
    gridRow: g.gridRow,
  }
}

export interface TrainMeasurements {
  gears: GearMeasurements[]
  centerDistances: {
    from: number
    to: number
    mm: number
    ideal: number
    error: number
  }[]
  plate: {
    width: number
    depth: number
    thickness: number
    holes: number
    pitch: number
  }
  axle: { diameter: number; height: number; holeDiameter: number }
  span: number
}

export function measureTrain(
  gears: PlacedGear[],
  kit: KitSettings,
): TrainMeasurements {
  const size = plateSize(kit)
  const centerDistances = []
  for (let i = 1; i < gears.length; i++) {
    const mm = centerDistance(gears[i - 1], gears[i])
    const ideal = idealCenterDistance(gears[i - 1], gears[i])
    centerDistances.push({
      from: i,
      to: i + 1,
      mm,
      ideal,
      error: mm - ideal,
    })
  }

  let span = 0
  if (gears.length >= 2) {
    const first = gears[0]
    const last = gears[gears.length - 1]
    span = Math.hypot(last.x - first.x, last.y - first.y)
  }

  return {
    gears: gears.map((g) => measureGear(g, kit.axleDiameter)),
    centerDistances,
    plate: {
      width: size.width,
      depth: size.depth,
      thickness: kit.plateThickness,
      holes: kit.gridCols * kit.gridRows,
      pitch: kit.gridPitch,
    },
    axle: {
      diameter: kit.axleDiameter,
      height: kit.axleHeight,
      holeDiameter: kit.holeDiameter,
    },
    span,
  }
}
