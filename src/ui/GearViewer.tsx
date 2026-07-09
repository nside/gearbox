import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { CRANK, crankArmTip } from '../gear/crank'
import { gearSvgPath } from '../gear/gearProfile'
import { allHoles, nearestHole, plateBoundsFromKit } from '../gear/grid'
import type { KitSettings, Mode, PlacedGear } from '../gear/types'
import { updateKinematics } from '../sim/kinematics'
import { explainTeeth } from './concepts'
import { centerDistance, fmtMm } from './measurements'
import { gearLabelLines, gearLabelOffset } from '../gear/gearLabel'

interface Props {
  gears: PlacedGear[]
  kit: KitSettings
  mode: Mode
  spinning: boolean
  rpm: number
  showPlate: boolean
  selectedIndex: number
  maxTeeth: number
  canAdd: boolean
  onSelect: (index: number) => void
  onTeeth: (index: number, teeth: number) => void
  onMoveToHole: (index: number, col: number, row: number) => void
  onAdd: () => void
  onRemoveSelected: () => void
}

type DragState = { index: number } | null

function svgPoint(
  svg: SVGSVGElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const pt = svg.createSVGPoint()
  pt.x = clientX
  pt.y = clientY
  const ctm = svg.getScreenCTM()
  if (!ctm) return { x: 0, y: 0 }
  const local = pt.matrixTransform(ctm.inverse())
  return { x: local.x, y: local.y }
}

export function GearViewer({
  gears,
  kit,
  mode,
  spinning,
  rpm,
  showPlate,
  selectedIndex,
  maxTeeth,
  canAdd,
  onSelect,
  onTeeth,
  onMoveToHole,
  onAdd,
  onRemoveSelected,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [driverAngle, setDriverAngle] = useState(0)
  const angleRef = useRef(0)
  const dragRef = useRef<DragState>(null)
  const lastHoleRef = useRef<string | null>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!spinning) return
    let frame = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      angleRef.current += ((rpm * 2 * Math.PI) / 60) * dt
      setDriverAngle(angleRef.current)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [spinning, rpm])

  const animated = updateKinematics(gears, driverAngle)
  const bounds = plateBoundsFromKit(kit)
  const holes = useMemo(() => allHoles(kit), [kit])
  const holeCount = kit.gridCols * kit.gridRows
  const pinKeys = useMemo(
    () => new Set(animated.map((g) => `${g.gridCol},${g.gridRow}`)),
    [animated],
  )

  const pad = 48
  const driver = animated[0]
  const tipPreview = driver ? crankArmTip(driver, driver.angle) : null
  const crankPad = CRANK.handleDiameter / 2 + 6
  let minX = bounds.minX
  let minY = bounds.minY
  let maxX = bounds.maxX
  let maxY = bounds.maxY
  if (tipPreview) {
    minX = Math.min(minX, tipPreview.x - crankPad)
    minY = Math.min(minY, tipPreview.y - crankPad)
    maxX = Math.max(maxX, tipPreview.x + crankPad)
    maxY = Math.max(maxY, tipPreview.y + crankPad)
  }
  const vbW = maxX - minX + pad * 2
  const vbH = maxY - minY + pad * 2 + 6
  const ox = minX - pad
  const oy = minY - pad - 4

  const selected =
    selectedIndex >= 0 ? (animated[selectedIndex] ?? null) : null
  const last = animated[animated.length - 1]
  const parentOfLast =
    animated.length > 1 ? animated[animated.length - 2] : null
  const addDir = parentOfLast
    ? Math.atan2(last.y - parentOfLast.y, last.x - parentOfLast.x)
    : 0
  const ghostX = last
    ? last.x + Math.cos(addDir) * (last.tipRadius + 11)
    : 40
  const ghostY = last
    ? last.y + Math.sin(addDir) * (last.tipRadius + 11)
    : 0

  const toPct = (x: number, y: number) => ({
    left: `${((x - ox) / vbW) * 100}%`,
    top: `${((y - oy) / vbH) * 100}%`,
  })

  const minTeeth = 12
  const isLastSelected =
    selectedIndex >= 0 && selectedIndex === animated.length - 1
  const holeR = kit.holeDiameter / 2
  const collarR = kit.pinCollarDiameter / 2

  const endDrag = () => {
    dragRef.current = null
    lastHoleRef.current = null
    setDragging(false)
  }

  const onPointerDownGear = (e: ReactPointerEvent, index: number) => {
    e.stopPropagation()
    e.preventDefault()
    const svg = svgRef.current
    if (!svg) return
    onSelect(index)
    if (!animated[index]) return
    const g = animated[index]
    dragRef.current = { index }
    lastHoleRef.current = `${g.gridCol},${g.gridRow}`
    setDragging(true)
    svg.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: ReactPointerEvent) => {
    const drag = dragRef.current
    const svg = svgRef.current
    if (!drag || !svg) return
    const p = svgPoint(svg, e.clientX, e.clientY)
    const hole = nearestHole(p.x, p.y, kit)
    const key = `${hole.col},${hole.row}`
    if (key === lastHoleRef.current) return
    lastHoleRef.current = key
    onMoveToHole(drag.index, hole.col, hole.row)
  }

  const onPointerUp = (e: ReactPointerEvent) => {
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId)
    }
    endDrag()
  }

  return (
    <div className={`gear-viewer-wrap ${dragging ? 'is-dragging' : ''}`}>
      <svg
        ref={svgRef}
        className="gear-viewer"
        viewBox={`${ox} ${oy} ${vbW} ${vbH}`}
        role="img"
        aria-label="Train d'engrenages — clique et glisse"
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerDown={() => onSelect(-1)}
      >
        <defs>
          <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="1.5"
              stdDeviation="1.2"
              floodOpacity="0.25"
            />
          </filter>
          <pattern
            id="woodGrain"
            patternUnits="userSpaceOnUse"
            width="40"
            height="40"
          >
            <rect width="40" height="40" fill="#d4b896" />
            <path
              d="M0 8 Q20 6 40 10 M0 20 Q20 22 40 18 M0 32 Q20 30 40 34"
              fill="none"
              stroke="#c4a574"
              strokeWidth="1.2"
              opacity="0.5"
            />
          </pattern>
        </defs>

        {showPlate && (
          <g filter="url(#softShadow)" style={{ pointerEvents: 'none' }}>
            <rect
              x={bounds.minX}
              y={bounds.minY}
              width={bounds.width}
              height={bounds.depth}
              rx={3}
              fill="url(#woodGrain)"
              stroke="#8a6a45"
              strokeWidth={0.6}
            />
            {holes.map((h) => {
              const pinned = pinKeys.has(`${h.col},${h.row}`)
              return (
                <circle
                  key={`hole-${h.col}-${h.row}`}
                  cx={h.x}
                  cy={h.y}
                  r={holeR}
                  fill={pinned ? '#4b5563' : '#a08060'}
                  stroke={pinned ? '#1f2937' : '#8a6a45'}
                  strokeWidth={0.25}
                  opacity={pinned ? 0.95 : 0.55}
                />
              )
            })}
            {animated.map((g) => (
              <circle
                key={`pin-${g.id}`}
                cx={g.x}
                cy={g.y}
                r={collarR}
                fill="#6b7280"
                stroke="#374151"
                strokeWidth={0.35}
                opacity={0.9}
              />
            ))}
          </g>
        )}

        {animated.map((g, i) => {
          if (i === 0) return null
          const parent = animated[i - 1]
          const midX = (parent.x + g.x) / 2
          const midY = (parent.y + g.y) / 2
          const dist = centerDistance(parent, g)
          const ang = Math.atan2(g.y - parent.y, g.x - parent.x)
          const labelOff = 3.2
          const lx = midX + Math.cos(ang + Math.PI / 2) * labelOff
          const ly = midY + Math.sin(ang + Math.PI / 2) * labelOff
          return (
            <g key={`link-${g.id}`} style={{ pointerEvents: 'none' }}>
              <line
                x1={parent.x}
                y1={parent.y}
                x2={g.x}
                y2={g.y}
                stroke="#1c1712"
                strokeWidth={0.35}
                strokeDasharray="1.2 1.4"
                opacity={0.28}
              />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                className="dim-label"
              >
                {fmtMm(dist)}
              </text>
            </g>
          )
        })}

        {animated.map((g, i) => {
          const isSelected = i === selectedIndex
          const isDriver = i === 0
          return (
            <g
              key={g.id}
              className={`gear-hit ${isSelected ? 'is-selected' : ''} ${isDriver ? 'is-driver' : ''}`}
              filter="url(#softShadow)"
              onPointerDown={(e) => onPointerDownGear(e, i)}
              style={{ cursor: 'grab' }}
            >
              {isSelected && (
                <>
                  <circle
                    cx={g.x}
                    cy={g.y}
                    r={g.tipRadius + 2.2}
                    fill="none"
                    stroke="#2f6f6a"
                    strokeWidth={1.1}
                    strokeDasharray="2.5 1.8"
                    opacity={0.9}
                    style={{ pointerEvents: 'none' }}
                  >
                    <animateTransform
                      attributeName="transform"
                      type="rotate"
                      from={`0 ${g.x} ${g.y}`}
                      to={`360 ${g.x} ${g.y}`}
                      dur="12s"
                      repeatCount="indefinite"
                    />
                  </circle>
                  <circle
                    cx={g.x}
                    cy={g.y}
                    r={g.pitchRadius}
                    fill="none"
                    stroke="#2f6f6a"
                    strokeWidth={0.35}
                    strokeDasharray="1.5 1.2"
                    opacity={0.55}
                    style={{ pointerEvents: 'none' }}
                  />
                  <line
                    x1={g.x - g.tipRadius}
                    y1={g.y - g.tipRadius - 3.5}
                    x2={g.x + g.tipRadius}
                    y2={g.y - g.tipRadius - 3.5}
                    stroke="#1c1712"
                    strokeWidth={0.3}
                    opacity={0.55}
                    style={{ pointerEvents: 'none' }}
                  />
                  <line
                    x1={g.x - g.tipRadius}
                    y1={g.y - g.tipRadius - 2.2}
                    x2={g.x - g.tipRadius}
                    y2={g.y - g.tipRadius - 4.8}
                    stroke="#1c1712"
                    strokeWidth={0.3}
                    opacity={0.55}
                    style={{ pointerEvents: 'none' }}
                  />
                  <line
                    x1={g.x + g.tipRadius}
                    y1={g.y - g.tipRadius - 2.2}
                    x2={g.x + g.tipRadius}
                    y2={g.y - g.tipRadius - 4.8}
                    stroke="#1c1712"
                    strokeWidth={0.3}
                    opacity={0.55}
                    style={{ pointerEvents: 'none' }}
                  />
                  <text
                    x={g.x}
                    y={g.y - g.tipRadius - 5.2}
                    textAnchor="middle"
                    className="dim-label"
                    style={{ pointerEvents: 'none' }}
                  >
                    Ø{fmtMm(g.tipRadius * 2)}
                  </text>
                </>
              )}
              <path
                d={gearSvgPath(g, g.x, g.y, g.angle)}
                fill={g.color}
                stroke={isSelected ? '#1c1712' : '#1a1208'}
                strokeWidth={isSelected ? 0.55 : 0.35}
                strokeLinejoin="round"
              />
              <circle
                cx={g.x}
                cy={g.y}
                r={g.boreDiameter / 2}
                fill="#1a1208"
                opacity={0.85}
                style={{ pointerEvents: 'none' }}
              />
              {/* Crank peg sockets on the driver gear */}
              {isDriver &&
                (
                  [
                    [CRANK.pegRadius, 0],
                    [-CRANK.pegRadius, 0],
                  ] as const
                ).map(([lx, ly], pi) => {
                  const c = Math.cos(g.angle)
                  const s = Math.sin(g.angle)
                  const px = g.x + lx * c - ly * s
                  const py = g.y + lx * s + ly * c
                  return (
                    <circle
                      key={`peg-${pi}`}
                      cx={px}
                      cy={py}
                      r={CRANK.pegDiameter / 2}
                      fill="#1a1208"
                      opacity={0.7}
                      style={{ pointerEvents: 'none' }}
                    />
                  )
                })}
              {/* Manivelle on the main (driver) gear */}
              {isDriver &&
                (() => {
                  const tip = crankArmTip(g, g.angle)
                  const hubR = CRANK.hubDiameter / 2
                  return (
                    <g className="crank" style={{ pointerEvents: 'none' }}>
                      <circle
                        cx={g.x}
                        cy={g.y}
                        r={hubR}
                        fill="#c9a227"
                        stroke="#5c3d2e"
                        strokeWidth={0.45}
                        opacity={0.95}
                      />
                      <line
                        x1={g.x}
                        y1={g.y}
                        x2={tip.x}
                        y2={tip.y}
                        stroke="#5c3d2e"
                        strokeWidth={CRANK.armWidth * 0.35}
                        strokeLinecap="round"
                      />
                      <line
                        x1={g.x}
                        y1={g.y}
                        x2={tip.x}
                        y2={tip.y}
                        stroke="#d4a84b"
                        strokeWidth={CRANK.armWidth * 0.22}
                        strokeLinecap="round"
                      />
                      <circle
                        cx={tip.x}
                        cy={tip.y}
                        r={CRANK.handleDiameter / 2}
                        fill="#a85a32"
                        stroke="#5c3d2e"
                        strokeWidth={0.4}
                      />
                      <circle
                        cx={tip.x}
                        cy={tip.y}
                        r={1.6}
                        fill="#fff8e7"
                        opacity={0.45}
                      />
                      <text
                        x={g.x}
                        y={g.y + hubR + 3.2}
                        textAnchor="middle"
                        className="crank-label"
                      >
                        manivelle
                      </text>
                    </g>
                  )
                })()}
              {!isDriver && (
                <line
                  x1={g.x}
                  y1={g.y}
                  x2={g.x + Math.cos(g.angle) * g.pitchRadius}
                  y2={g.y + Math.sin(g.angle) * g.pitchRadius}
                  stroke="#fff8e7"
                  strokeWidth={0.5}
                  opacity={0.55}
                  style={{ pointerEvents: 'none' }}
                />
              )}
              {!isDriver && (
                <text
                  x={g.x + gearLabelOffset(g).x}
                  y={g.y + gearLabelOffset(g).y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="gear-emboss"
                  style={{ pointerEvents: 'none' }}
                >
                  {gearLabelLines(g).map((line, li, arr) => (
                    <tspan
                      key={line}
                      x={g.x + gearLabelOffset(g).x}
                      dy={
                        li === 0
                          ? arr.length === 1
                            ? 0
                            : -((arr.length - 1) * 2.4) / 2
                          : 2.4
                      }
                    >
                      {line}
                    </tspan>
                  ))}
                </text>
              )}
              <text
                x={g.x}
                y={g.y + g.tipRadius + 4.8}
                textAnchor="middle"
                className="gear-label"
                style={{ pointerEvents: 'none' }}
              >
                {isDriver ? 'moteur · ' : ''}Ø{Math.round(g.tipRadius * 2)} mm
              </text>
            </g>
          )
        })}

        {showPlate && (
          <text
            x={bounds.minX + bounds.width / 2}
            y={bounds.maxY + 5.5}
            textAnchor="middle"
            className="dim-label plate-dim"
            style={{ pointerEvents: 'none' }}
          >
            plaque universelle {Math.round(bounds.width)} ×{' '}
            {Math.round(bounds.depth)} mm · {holeCount} trous
          </text>
        )}
      </svg>

      {selected && !dragging && (
        <div
          className="gear-hud-stack"
          style={toPct(selected.x, selected.y - selected.tipRadius - 6)}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="gear-hud">
            <button
              type="button"
              className="hud-btn"
              aria-label="Moins de dents"
              title="Enlever une dent — l’engrenage devient plus petit et plus rapide"
              disabled={selected.teeth <= minTeeth}
              onClick={() => onTeeth(selectedIndex, selected.teeth - 1)}
            >
              −
            </button>
            <div className="hud-meta">
              <strong>{selected.teeth}</strong>
              <span>dents</span>
            </div>
            <button
              type="button"
              className="hud-btn"
              aria-label="Plus de dents"
              title="Ajouter une dent — l’engrenage devient plus grand et plus lent"
              disabled={selected.teeth >= maxTeeth}
              onClick={() => onTeeth(selectedIndex, selected.teeth + 1)}
            >
              +
            </button>
            {isLastSelected && animated.length > 1 && (
              <button
                type="button"
                className="hud-btn danger"
                aria-label="Retirer cet engrenage"
                title="Retirer le dernier engrenage du train"
                onClick={onRemoveSelected}
              >
                ×
              </button>
            )}
          </div>
          <p className="gear-hud-tip">
            {explainTeeth(selected.teeth, selectedIndex === 0)}
          </p>
        </div>
      )}

      {canAdd && last && (
        <button
          type="button"
          className="add-ghost"
          style={toPct(ghostX, ghostY)}
          aria-label="Ajouter un engrenage"
          title="Ajouter un engrenage qui s’engrène avec le précédent"
          onClick={(e) => {
            e.stopPropagation()
            onAdd()
          }}
        >
          +
        </button>
      )}

      {!dragging && selectedIndex < 0 && (
        <p className="canvas-hint">
          {mode === 'decouverte'
            ? 'Touche un engrenage · −/+ pour les dents · glisse sur un trou'
            : 'Sélectionne · règle les dents · glisse pour changer de trou'}
        </p>
      )}
    </div>
  )
}
