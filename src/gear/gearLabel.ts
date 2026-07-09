import {
  booleans,
  extrusions,
  geometries,
  measurements,
  text,
  transforms,
} from '@jscad/modeling'
import type Geom3 from '@jscad/modeling/src/geometries/geom3/type'
import type { GearSpec } from './types'

const { path2 } = geometries
const { vectorText } = text
const { extrudeRectangular } = extrusions
const { union } = booleans
const { translate } = transforms
const { measureBoundingBox } = measurements

/**
 * Raised (embossed) single-line vector text as a solid.
 * Hershey simplex — ASCII only.
 */
export function embossedText(
  lines: string[],
  options: {
    height?: number
    stroke?: number
    depth?: number
    lineSpacing?: number
  } = {},
): Geom3 | null {
  const height = options.height ?? 3.2
  const stroke = options.stroke ?? Math.max(0.35, height * 0.12)
  const depth = options.depth ?? 0.6
  const lineSpacing = options.lineSpacing ?? 1.35

  const segments = vectorText({
    height,
    align: 'center',
    lineSpacing,
    letterSpacing: 1.05,
    extrudeOffset: stroke,
    input: lines.join('\n'),
  })

  if (!segments.length) return null

  const strokes = segments.map((segment) => {
    const path = path2.fromPoints({ closed: false }, segment)
    return extrudeRectangular({ size: stroke, height: depth }, path)
  })

  let solid = (strokes.length === 1 ? strokes[0] : union(...strokes)) as Geom3

  const [[minX, minY], [maxX, maxY]] = measureBoundingBox(solid)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  solid = translate([-cx, -cy, 0], solid) as Geom3

  return solid
}

/** Compact parameter label for a gear face (ASCII, printable). */
export function gearLabelLines(spec: GearSpec): string[] {
  const moduleStr =
    Number.isInteger(spec.module) || Math.abs(spec.module % 1) < 1e-6
      ? String(spec.module)
      : spec.module.toFixed(1)
  // One line when the hub ring is tight; three lines when there's room
  const ring = gearLabelRing(spec)
  if (ring.width < 4.5) {
    return [`${spec.teeth}D M${moduleStr} E${Math.round(spec.thickness)}`]
  }
  return [
    `${spec.teeth}D`,
    `M${moduleStr}`,
    `E${Math.round(spec.thickness)}`,
  ]
}

/** Usable hub face between bore and tooth roots (mm). */
export function gearLabelRing(spec: GearSpec): {
  inner: number
  outer: number
  mid: number
  width: number
} {
  const inner = spec.boreDiameter / 2 + 1.4
  const outer = Math.max(inner + 1.5, spec.rootRadius - 1.0)
  return {
    inner,
    outer,
    mid: (inner + outer) / 2,
    width: outer - inner,
  }
}

/**
 * Offset of the label block from gear center — sits on the hub ring,
 * clear of the pin / bore.
 */
export function gearLabelOffset(spec: GearSpec): { x: number; y: number } {
  const ring = gearLabelRing(spec)
  // Place along +Y so text sits on the solid face above the hole
  return { x: 0, y: ring.mid }
}

/**
 * Embossed label on the hub ring (not over the center hole).
 */
export function gearLabelSolid(spec: GearSpec): Geom3 | null {
  const ring = gearLabelRing(spec)
  if (ring.width < 2.2) return null

  const lines = gearLabelLines(spec)
  const singleLine = lines.length === 1

  // Chord length available across the ring at mid radius (~60° arc)
  const maxWidth = singleLine
    ? Math.min(ring.mid * 1.6, ring.outer * 1.4)
    : Math.min(ring.mid * 1.1, ring.width * 2.2)

  let height = singleLine
    ? Math.min(2.8, ring.width * 0.7)
    : Math.min(2.6, ring.width * 0.42)
  height = Math.max(1.4, height)

  let label = embossedText(lines, {
    height,
    stroke: Math.max(0.28, height * 0.12),
    depth: 0.55,
    lineSpacing: 1.15,
  })
  if (!label) return null

  const [[minX, minY], [maxX, maxY]] = measureBoundingBox(label)
  const w = maxX - minX
  const h = maxY - minY

  if (w > maxWidth && w > 0) {
    const scale = (maxWidth / w) * 0.9
    label = embossedText(lines, {
      height: height * scale,
      stroke: Math.max(0.26, height * scale * 0.12),
      depth: 0.55,
      lineSpacing: 1.15,
    })
    if (!label) return null
  }

  // Keep the block inside the ring radially
  const [[, minY2], [, maxY2]] = measureBoundingBox(label)
  const blockH = maxY2 - minY2
  const offset = gearLabelOffset(spec)
  // Nudge so the whole block stays between inner and outer
  let y = offset.y
  if (y - blockH / 2 < ring.inner) {
    y = ring.inner + blockH / 2 + 0.2
  }
  if (y + blockH / 2 > ring.outer) {
    y = ring.outer - blockH / 2 - 0.2
  }

  void h
  void minY

  return translate([offset.x, y, spec.thickness], label) as Geom3
}
