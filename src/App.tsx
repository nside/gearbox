import { useCallback, useEffect, useMemo, useState } from 'react'
import type { KitSettings, Mode, PlacedGear } from './gear/types'
import { DEFAULT_KIT } from './gear/types'
import { createGearSpec } from './gear/gearProfile'
import { kitForModule, occupiedKeys, gridPitchFor } from './gear/grid'
import {
  addGearToTrain,
  createDefaultTrain,
  removeLastGear,
  setTeethAt,
  placeDriver,
  placeMeshing,
  moveGearToHole,
} from './sim/kinematics'
import { exportKitZip } from './kit/exportKit'
import { GearViewer } from './ui/GearViewer'
import { Inspector } from './ui/SidePanel'
import { MeasurePanel } from './ui/MeasurePanel'
import { LessonBanner } from './ui/ConceptTip'
import { CONCEPTS, MODE_INFO, explainRatio } from './ui/concepts'

const STORAGE_KEY = 'atelier-engrenages-v2'

interface SavedState {
  mode: Mode
  teeth: number[]
  angles: number[]
  module: number
  thickness: number
  boreDiameter: number
  kit: KitSettings
}

function loadSaved(): SavedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as SavedState
  } catch {
    return null
  }
}

function migrateKit(raw: Partial<KitSettings> | undefined, module: number): KitSettings {
  const base = { ...DEFAULT_KIT, ...raw }
  // Old default was 41×25 at pitch=module — holes overlapped and plate was huge
  const oldHugeGrid =
    (raw?.gridCols ?? 0) >= 30 || (raw?.gridRows ?? 0) >= 20
  return {
    ...base,
    includePlate: raw?.includePlate ?? false,
    gridCols: oldHugeGrid ? DEFAULT_KIT.gridCols : base.gridCols,
    gridRows: oldHugeGrid ? DEFAULT_KIT.gridRows : base.gridRows,
    gridPitch: gridPitchFor(module, base.holeDiameter),
  }
}

function buildTrain(
  teeth: number[],
  module: number,
  thickness: number,
  boreDiameter: number,
  kit: KitSettings,
  angles: number[] = [],
): PlacedGear[] {
  if (teeth.length === 0) return createDefaultTrain([20, 30], kit)
  const overrides = { module, thickness, boreDiameter }
  const gears: PlacedGear[] = []
  const first = createGearSpec(teeth[0], overrides, crypto.randomUUID(), 0)
  gears.push(placeDriver(first, kit))
  for (let i = 1; i < teeth.length; i++) {
    const spec = createGearSpec(
      teeth[i],
      overrides,
      crypto.randomUUID(),
      i,
    )
    const angle = angles[i] ?? 0
    gears.push(
      placeMeshing(gears[i - 1], spec, angle, kit, occupiedKeys(gears)),
    )
  }
  return gears
}

export default function App() {
  const saved = loadSaved()
  const [mode, setMode] = useState<Mode>(saved?.mode ?? 'decouverte')
  const initialModule = saved?.module ?? 2
  const initialKit = migrateKit(saved?.kit, initialModule)
  const [kit, setKit] = useState<KitSettings>(() => initialKit)
  const [module, setModule] = useState(initialModule)
  const [thickness, setThickness] = useState(saved?.thickness ?? 6)
  const [boreDiameter, setBore] = useState(saved?.boreDiameter ?? 5.2)
  const [gears, setGears] = useState<PlacedGear[]>(() =>
    buildTrain(
      saved?.teeth ?? [16, 24],
      initialModule,
      saved?.thickness ?? 6,
      saved?.boreDiameter ?? 5.2,
      initialKit,
      saved?.angles ?? [],
    ),
  )
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [showPlate, setShowPlate] = useState(initialKit.includePlate)
  const [message, setMessage] = useState<string | null>(null)
  const [showLexique, setShowLexique] = useState(false)

  useEffect(() => {
    const state: SavedState = {
      mode,
      teeth: gears.map((g) => g.teeth),
      angles: gears.map((g) => g.connectionAngle),
      module,
      thickness,
      boreDiameter,
      kit,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }, [mode, gears, module, thickness, boreDiameter, kit])

  const ratio = useMemo(() => explainRatio(gears), [gears])
  const modeInfo = MODE_INFO[mode]
  const maxTeeth = mode === 'ingenieur' ? 60 : 40
  const canAdd = !(mode === 'decouverte' && gears.length >= 3)

  const rebuildWithParams = useCallback(
    (
      nextModule: number,
      nextThickness: number,
      nextBore: number,
      nextKit: KitSettings,
    ) => {
      setGears((prev) =>
        buildTrain(
          prev.map((g) => g.teeth),
          nextModule,
          nextThickness,
          nextBore,
          nextKit,
          prev.map((g) => g.connectionAngle),
        ),
      )
    },
    [],
  )

  const onTeeth = (i: number, teeth: number) => {
    setGears((prev) => setTeethAt(prev, i, teeth, kit))
  }

  const onMoveToHole = (i: number, col: number, row: number) => {
    setGears((prev) => moveGearToHole(prev, i, col, row, kit))
  }

  const onAdd = () => {
    if (!canAdd) {
      setMessage('En Découverte : maximum 3 engrenages')
      return
    }
    setGears((prev) => {
      const next = addGearToTrain(prev, 20, kit)
      setSelectedIndex(next.length - 1)
      return next
    })
  }

  const onRemove = () => {
    setGears((prev) => removeLastGear(prev))
    setSelectedIndex((i) => Math.max(0, Math.min(i, gears.length - 2)))
  }

  const onReset = () => {
    const teeth = mode === 'decouverte' ? [16, 24] : [16, 24, 18]
    setGears(buildTrain(teeth, module, thickness, boreDiameter, kit))
    setSelectedIndex(0)
    setSpinning(false)
    setMessage(null)
  }

  const onExport = async () => {
    setExporting(true)
    setMessage('Préparation du kit…')
    try {
      await exportKitZip(gears, kit)
      setMessage(
        kit.includePlate
          ? 'Kit téléchargé ! Engrenages, plaque et broches — ouvre le ZIP dans Bambu Studio.'
          : 'Kit téléchargé ! Engrenages et broches (sans plaque). Ouvre le ZIP dans Bambu Studio.',
      )
    } catch (err) {
      console.error(err)
      setMessage('Erreur pendant l’export. Réessaie.')
    } finally {
      setExporting(false)
    }
  }

  const updateKit = (partial: Partial<KitSettings>) => {
    setKit((prev) => {
      let next = { ...prev, ...partial }
      if (partial.holeDiameter !== undefined) {
        next = {
          ...next,
          gridPitch: gridPitchFor(module, next.holeDiameter),
        }
      }
      if (partial.includePlate !== undefined) {
        setShowPlate(partial.includePlate)
        // Layout pitch changes with plate on/off — re-place the train
        rebuildWithParams(module, thickness, boreDiameter, next)
      }
      return next
    })
  }

  // Rebuild train when grid geometry changes
  const onKitGrid = (partial: Partial<KitSettings>) => {
    setKit((prev) => {
      let next = { ...prev, ...partial }
      if (partial.holeDiameter !== undefined) {
        next = {
          ...next,
          gridPitch: gridPitchFor(module, next.holeDiameter),
        }
      }
      rebuildWithParams(module, thickness, boreDiameter, next)
      return next
    })
  }

  return (
    <div className={`app mode-${mode}`}>
      <header className="hero">
        <p className="eyebrow">Imprimante 3D · Bambu P1S</p>
        <h1>Atelier d’engrenages</h1>
        <p className="tagline">
          Apprends comment les engrenages travaillent ensemble — puis imprime
          ton kit.
        </p>
      </header>

      <LessonBanner title={modeInfo.label} text={modeInfo.lesson} />

      <main className="stage">
        <div className="viewport">
          <GearViewer
            gears={gears}
            kit={kit}
            mode={mode}
            spinning={spinning}
            rpm={24}
            showPlate={showPlate}
            selectedIndex={selectedIndex}
            maxTeeth={maxTeeth}
            canAdd={canAdd}
            onSelect={setSelectedIndex}
            onTeeth={onTeeth}
            onMoveToHole={onMoveToHole}
            onAdd={onAdd}
            onRemoveSelected={onRemove}
          />
          <div className="viewport-chrome">
            <div
              className="ratio-badge"
              aria-live="polite"
              title={CONCEPTS.rapport.text}
            >
              <span className="ratio-label">Rapport</span>
              <strong>{ratio.short}</strong>
            </div>
            <button
              type="button"
              className="chrome-toggle"
              title={CONCEPTS.plaque.text}
              onClick={() => {
                const next = !showPlate
                setShowPlate(next)
                setKit((k) => {
                  const updated = { ...k, includePlate: next }
                  rebuildWithParams(module, thickness, boreDiameter, updated)
                  return updated
                })
              }}
            >
              {showPlate ? 'Plaque' : 'Sans plaque'}
            </button>
          </div>
          {gears.length >= 2 && (
            <p className="ratio-explain" title={CONCEPTS.rapport.text}>
              {ratio.detail}
            </p>
          )}
        </div>

        <div className="side-stack">
          <MeasurePanel
            gears={gears}
            kit={kit}
            mode={mode}
            selectedIndex={selectedIndex}
          />
          <Inspector
            mode={mode}
            gears={gears}
            kit={kit}
            selectedIndex={selectedIndex}
            onModule={(m) => {
              const nextKit = kitForModule(kit, m)
              setModule(m)
              setKit(nextKit)
              rebuildWithParams(m, thickness, boreDiameter, nextKit)
            }}
            onThickness={(t) => {
              setThickness(t)
              rebuildWithParams(module, t, boreDiameter, kit)
            }}
            onBore={(b) => {
              setBore(b)
              rebuildWithParams(module, thickness, b, kit)
            }}
            onKit={(partial) => updateKit(partial)}
            onKitGrid={(partial) => onKitGrid(partial)}
            module={module}
          />
        </div>
      </main>

      <nav className="modes" aria-label="Niveau de difficulté">
        {(Object.keys(MODE_INFO) as Mode[]).map((id) => (
          <button
            key={id}
            type="button"
            className={mode === id ? 'active' : ''}
            title={MODE_INFO[id].blurb}
            onClick={() => setMode(id)}
          >
            <span className="mode-name">{MODE_INFO[id].label}</span>
            <span className="mode-blurb">{MODE_INFO[id].blurb}</span>
          </button>
        ))}
      </nav>

      <footer className="toolbar">
        <button
          type="button"
          className="btn ghost"
          title="Remet le train d’engrenages de départ"
          onClick={onReset}
        >
          Recommencer
        </button>
        <button
          type="button"
          className={`btn primary ${spinning ? 'on' : ''}`}
          title={
            spinning
              ? 'Arrêter la simulation'
              : 'Voir les engrenages tourner — sens inverse à chaque contact'
          }
          onClick={() => setSpinning((s) => !s)}
        >
          {spinning ? 'Stop' : 'Tourne !'}
        </button>
        <button
          type="button"
          className="btn print"
          disabled={exporting || gears.length === 0}
          title={CONCEPTS.kit.text}
          onClick={onExport}
        >
          {exporting ? 'Export…' : 'Imprimer le kit'}
        </button>
        <button
          type="button"
          className={`btn ghost ${showLexique ? 'on-soft' : ''}`}
          aria-expanded={showLexique}
          onClick={() => setShowLexique((s) => !s)}
        >
          Lexique
        </button>
      </footer>

      {showLexique && (
        <section className="lexique" aria-label="Lexique des engrenages">
          <header>
            <h2>Lexique</h2>
            <button
              type="button"
              className="lexique-close"
              onClick={() => setShowLexique(false)}
            >
              Fermer
            </button>
          </header>
          <ul>
            {Object.values(CONCEPTS).map((c) => (
              <li key={c.title}>
                <strong>{c.title}</strong>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {message && (
        <p className="toast" role="status">
          {message}
          <button type="button" onClick={() => setMessage(null)}>
            OK
          </button>
        </p>
      )}
    </div>
  )
}
