export type Mode = 'decouverte' | 'explorateur' | 'ingenieur'

export interface GearParams {
  teeth: number
  module: number
  pressureAngleDeg: number
  thickness: number
  boreDiameter: number
  clearance: number
}

export interface GearSpec extends GearParams {
  id: string
  color: string
  /** Pitch radius in mm */
  pitchRadius: number
  /** Tip (outside) radius in mm */
  tipRadius: number
  /** Root radius in mm */
  rootRadius: number
}

export interface PlacedGear extends GearSpec {
  x: number
  y: number
  /** Absolute rotation in radians */
  angle: number
  /** Parent gear id for meshing chain, null = driver */
  parentId: string | null
  /** Angle of connection from parent center, radians */
  connectionAngle: number
  /** Grid cell indices on the universal plate */
  gridCol: number
  gridRow: number
}

export interface KitSettings {
  /** Include the universal plate in the printable kit (rarely needed) */
  includePlate: boolean
  plateThickness: number
  /** Shaft diameter that gears spin on (mm) */
  axleDiameter: number
  /** Shaft height above the plate (mm) */
  axleHeight: number
  /** Margin around the hole grid (mm) */
  plateMargin: number
  /**
   * Spacing between hole centers (mm).
   * Must be a multiple of the module (so mesh distances hit holes)
   * and ≥ holeDiameter + wall so holes don't overlap.
   */
  gridPitch: number
  gridCols: number
  gridRows: number
  /** Hole in the plate for the pin peg (mm) */
  holeDiameter: number
  /** Collar under the gear / on top of the plate (mm) */
  pinCollarDiameter: number
}

export const DEFAULT_GEAR: Omit<GearParams, 'teeth'> = {
  module: 2,
  pressureAngleDeg: 20,
  thickness: 6,
  boreDiameter: 5.2,
  clearance: 0.15,
}

export const DEFAULT_KIT: KitSettings = {
  includePlate: false,
  plateThickness: 3,
  axleDiameter: 5,
  axleHeight: 12,
  plateMargin: 8,
  // pitch = 4×module (8 mm): multiple of module, clears Ø5.2 holes
  gridPitch: 8,
  gridCols: 13,
  gridRows: 9,
  holeDiameter: 5.2,
  pinCollarDiameter: 8,
}

export const GEAR_COLORS = [
  '#c45c26',
  '#2a6f6f',
  '#c9a227',
  '#5c3d2e',
  '#3d5a80',
  '#8b4513',
]
