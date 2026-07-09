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
  return [
    `${spec.teeth}D`,
    `M${moduleStr}`,
    `E${Math.round(spec.thickness)}`,
  ]
}

/**
 * Embossed label sized to fit on the gear hub ring
 * (between bore and root circle).
 */
export function gearLabelSolid(spec: GearSpec): Geom3 | null {
  const inner = spec.boreDiameter / 2 + 1.2
  const outer = Math.max(inner + 2, spec.rootRadius - 1.2)
  const ringWidth = outer - inner
  if (ringWidth < 2.5) return null

  const maxWidth = (inner + outer) * 0.55
  let height = Math.min(3.8, ringWidth * 0.55, maxWidth / 4)
  height = Math.max(1.6, height)

  const lines = gearLabelLines(spec)
  let label = embossedText(lines, {
    height,
    stroke: Math.max(0.3, height * 0.11),
    depth: 0.55,
    lineSpacing: 1.25,
  })
  if (!label) return null

  const [[minX], [maxX]] = measureBoundingBox(label)
  const w = maxX - minX
  if (w > maxWidth && w > 0) {
    const scale = (maxWidth / w) * 0.92
    label = embossedText(lines, {
      height: height * scale,
      stroke: Math.max(0.28, height * scale * 0.11),
      depth: 0.55,
      lineSpacing: 1.25,
    })
    if (!label) return null
  }

  return translate([0, 0, spec.thickness], label) as Geom3
}
