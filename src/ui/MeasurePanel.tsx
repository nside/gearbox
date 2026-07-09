import type { KitSettings, Mode, PlacedGear } from '../gear/types'
import { CONCEPTS } from './concepts'
import { fmtMm, measureTrain } from './measurements'

interface Props {
  gears: PlacedGear[]
  kit: KitSettings
  mode: Mode
  selectedIndex: number
}

function Row({
  label,
  value,
  tip,
  warn,
}: {
  label: string
  value: string
  tip?: string
  warn?: boolean
}) {
  return (
    <div className={`measure-row ${warn ? 'warn' : ''}`} title={tip}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}

export function MeasurePanel({
  gears,
  kit,
  mode,
  selectedIndex,
}: Props) {
  if (gears.length === 0) return null

  const m = measureTrain(gears, kit)
  const idx = selectedIndex >= 0 ? selectedIndex : 0
  const g = m.gears[idx] ?? m.gears[0]
  const gearNum = idx + 1
  const showAdvanced = mode !== 'decouverte'

  return (
    <section className="measure-panel" aria-label="Mesures">
      <header>
        <h2>Mesures</h2>
        <span className="inspector-chip">#{gearNum}</span>
      </header>

      <div className="measure-block">
        <h3>Engrenage #{gearNum}</h3>
        <Row label="Dents" value={String(g.teeth)} tip={CONCEPTS.dents.text} />
        <Row
          label="Module"
          value={fmtMm(g.module)}
          tip={CONCEPTS.module.text}
        />
        <Row
          label="Trou grille"
          value={`col ${g.gridCol} · rangée ${g.gridRow}`}
          tip="Position de la broche sur la plaque universelle."
        />
        <Row
          label="Ø primitif"
          value={fmtMm(g.pitchDiameter)}
          tip="Diamètre où les dents se touchent (cercle primitif)."
        />
        <Row
          label="Ø extérieur"
          value={fmtMm(g.tipDiameter)}
          tip="Diamètre total de la pièce (bout des dents)."
        />
        {showAdvanced && (
          <Row
            label="Ø pied"
            value={fmtMm(g.rootDiameter)}
            tip="Diamètre au fond des dents."
          />
        )}
        <Row
          label="Épaisseur"
          value={fmtMm(g.thickness, 0)}
          tip={CONCEPTS.epaisseur.text}
        />
        <Row
          label="Trou (alésage)"
          value={fmtMm(g.boreDiameter)}
          tip={CONCEPTS.alesage.text}
        />
        <Row
          label="Jeu sur l’axe"
          value={fmtMm(g.axleClearance)}
          tip="Différence trou − axe. ~0,2 mm = tourne librement."
        />
      </div>

      {m.centerDistances.length > 0 && (
        <div className="measure-block">
          <h3>Entraxes (sur la grille)</h3>
          {m.centerDistances.map((cd) => (
            <Row
              key={`${cd.from}-${cd.to}`}
              label={`#${cd.from} → #${cd.to}`}
              value={`${fmtMm(cd.mm)}${
                Math.abs(cd.error) > 0.15
                  ? ` (idéal ${fmtMm(cd.ideal)})`
                  : ''
              }`}
              tip="Distance réelle entre trous. Idéal = somme des rayons primitifs."
              warn={Math.abs(cd.error) > 0.35}
            />
          ))}
        </div>
      )}

      <div className="measure-block">
        <h3>{kit.includePlate ? 'Plaque universelle' : 'Broches'}</h3>
        {kit.includePlate ? (
          <>
            <Row
              label="Taille"
              value={`${fmtMm(m.plate.width, 0)} × ${fmtMm(m.plate.depth, 0)}`}
              tip={CONCEPTS.plaque.text}
            />
            <Row
              label="Trous"
              value={`${m.plate.holes} (pas ${fmtMm(m.plate.pitch)})`}
              tip={CONCEPTS.grille.text}
            />
          </>
        ) : (
          <Row
            label="Plaque"
            value="non incluse"
            tip={CONCEPTS.plaque.text}
          />
        )}
        <Row
          label="Trou / broche"
          value={`${fmtMm(m.axle.holeDiameter)} / Ø${fmtMm(m.axle.diameter, 0)}`}
          tip={CONCEPTS.axes.text}
        />
        <Row label="Hauteur axe" value={fmtMm(m.axle.height, 0)} />
      </div>
    </section>
  )
}
