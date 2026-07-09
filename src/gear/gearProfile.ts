import type { GearParams, GearSpec } from './types'
import { DEFAULT_GEAR, GEAR_COLORS } from './types'

/** Pitch radius (mm): r = m * z / 2 */
export function pitchRadius(teeth: number, module: number): number {
  return (module * teeth) / 2
}

export function tipRadius(teeth: number, module: number): number {
  return pitchRadius(teeth, module) + module
}

export function rootRadius(
  teeth: number,
  module: number,
  clearance: number,
): number {
  return Math.max(
    pitchRadius(teeth, module) - module - clearance,
    module * 0.4,
  )
}

export function createGearSpec(
  teeth: number,
  overrides: Partial<GearParams> = {},
  id: string = crypto.randomUUID(),
  colorIndex = 0,
): GearSpec {
  const params: GearParams = {
    teeth,
    ...DEFAULT_GEAR,
    ...overrides,
  }
  return {
    ...params,
    id,
    color: GEAR_COLORS[colorIndex % GEAR_COLORS.length],
    pitchRadius: pitchRadius(params.teeth, params.module),
    tipRadius: tipRadius(params.teeth, params.module),
    rootRadius: rootRadius(params.teeth, params.module, params.clearance),
  }
}

function polar(r: number, theta: number): [number, number] {
  return [r * Math.cos(theta), r * Math.sin(theta)]
}

function rotatePoint(p: [number, number], angle: number): [number, number] {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]
}

/** Point on involute of base circle rb at radius r */
function involuteAtRadius(rb: number, r: number): [number, number] {
  const t = Math.sqrt(Math.max(0, (r / rb) ** 2 - 1))
  return [rb * (Math.cos(t) + t * Math.sin(t)), rb * (Math.sin(t) - t * Math.cos(t))]
}

/**
 * One tooth outline (right flank → tip → left flank), centered on +X.
 * OpenJSCAD / Hessmer-style involute spur tooth.
 */
function toothPoints(
  teeth: number,
  module: number,
  pressureAngleDeg: number,
  clearance: number,
  steps = 6,
): [number, number][] {
  const pitchR = pitchRadius(teeth, module)
  const tipR = tipRadius(teeth, module)
  const rootR = rootRadius(teeth, module, clearance)
  const baseR = pitchR * Math.cos((pressureAngleDeg * Math.PI) / 180)

  const halfTooth = Math.PI / teeth / 2
  const alpha = (pressureAngleDeg * Math.PI) / 180
  const pitchInvAngle = Math.tan(alpha) - alpha
  const offset = halfTooth + pitchInvAngle

  const startR = Math.max(baseR, rootR)
  const right: [number, number][] = []

  if (rootR < baseR) {
    right.push(polar(rootR, -offset))
  }

  for (let i = 0; i <= steps; i++) {
    const r = startR + ((tipR - startR) * i) / steps
    if (r <= baseR) {
      right.push(polar(baseR, -offset))
    } else {
      const inv = involuteAtRadius(baseR, r)
      const pitchPt = involuteAtRadius(baseR, Math.max(baseR * 1.0001, pitchR))
      const pitchAng = Math.atan2(pitchPt[1], pitchPt[0])
      right.push(rotatePoint(inv, -offset - pitchAng))
    }
  }

  const tipStart = right[right.length - 1]
  const tipA0 = Math.atan2(tipStart[1], tipStart[0])
  const tipA1 = -tipA0
  const tip: [number, number][] = []
  for (let i = 1; i < 4; i++) {
    tip.push(polar(tipR, tipA0 + ((tipA1 - tipA0) * i) / 4))
  }

  const left = right
    .slice()
    .reverse()
    .map(([x, y]) => [x, -y] as [number, number])

  return [...right, ...tip, ...left]
}

/** Closed 2D gear polygon in mm, centered at origin. */
export function gearOutlinePoints(
  teeth: number,
  module: number,
  pressureAngleDeg = 20,
  clearance = 0.15,
  steps = 6,
): [number, number][] {
  const tooth = toothPoints(teeth, module, pressureAngleDeg, clearance, steps)
  const rootR = rootRadius(teeth, module, clearance)
  const points: [number, number][] = []

  for (let t = 0; t < teeth; t++) {
    const rot = (t * 2 * Math.PI) / teeth
    const rotated = tooth.map((p) => rotatePoint(p, rot))

    if (points.length > 0) {
      const prev = points[points.length - 1]
      const next = rotated[0]
      let a0 = Math.atan2(prev[1], prev[0])
      let a1 = Math.atan2(next[1], next[0])
      if (a1 < a0) a1 += 2 * Math.PI
      for (let i = 1; i <= 2; i++) {
        points.push(polar(rootR, a0 + ((a1 - a0) * i) / 3))
      }
    }

    points.push(...rotated)
  }

  const first = points[0]
  const last = points[points.length - 1]
  let a0 = Math.atan2(last[1], last[0])
  let a1 = Math.atan2(first[1], first[0])
  if (a1 < a0) a1 += 2 * Math.PI
  for (let i = 1; i <= 2; i++) {
    points.push(polar(rootR, a0 + ((a1 - a0) * i) / 3))
  }

  return points
}

export function gearSvgPath(
  spec: Pick<GearSpec, 'teeth' | 'module' | 'pressureAngleDeg' | 'clearance'>,
  cx: number,
  cy: number,
  angle = 0,
  scale = 1,
): string {
  const pts = gearOutlinePoints(
    spec.teeth,
    spec.module,
    spec.pressureAngleDeg,
    spec.clearance,
  )
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return (
    pts
      .map(([x, y], i) => {
        const rx = x * c - y * s
        const ry = x * s + y * c
        return `${i === 0 ? 'M' : 'L'}${(cx + rx * scale).toFixed(2)} ${(cy + ry * scale).toFixed(2)}`
      })
      .join(' ') + ' Z'
  )
}
