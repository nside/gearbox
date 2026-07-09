import type { KitSettings, Mode, PlacedGear } from '../gear/types'
import { DEFAULT_GEAR } from '../gear/types'
import { CONCEPTS } from './concepts'
import { ChoiceChips, Stepper } from './controls'

interface Props {
  mode: Mode
  gears: PlacedGear[]
  kit: KitSettings
  module: number
  selectedIndex: number
  onModule: (module: number) => void
  onThickness: (thickness: number) => void
  onBore: (bore: number) => void
  onKit: (kit: Partial<KitSettings>) => void
  /** Kit changes that affect gear placement (cols/rows/holes) */
  onKitGrid: (kit: Partial<KitSettings>) => void
}

const MODULE_OPTIONS = [
  { value: 1.5, label: '1,5', hint: 'Dents petites — pièces compactes' },
  { value: 2, label: '2', hint: 'Recommandé pour le P1S' },
  { value: 2.5, label: '2,5', hint: 'Dents plus costaudes' },
  { value: 3, label: '3', hint: 'Grosses dents, plus faciles à voir' },
]

const THICKNESS_OPTIONS = [
  { value: 4, label: '4', hint: 'Fin et léger' },
  { value: 6, label: '6', hint: 'Solide — bon départ' },
  { value: 8, label: '8', hint: 'Très robuste' },
  { value: 10, label: '10', hint: 'Épais comme un jeton' },
]

const BORE_OPTIONS = [
  {
    value: 3.2,
    label: 'Ø3',
    hint: 'Trou 3,2 mm pour un axe de 3 mm',
  },
  {
    value: 4.2,
    label: 'Ø4',
    hint: 'Trou 4,2 mm pour un axe de 4 mm',
  },
  {
    value: 5.2,
    label: 'Ø5',
    hint: 'Trou 5,2 mm pour un axe de 5 mm (défaut)',
  },
  {
    value: 6.2,
    label: 'Ø6',
    hint: 'Trou 6,2 mm pour un axe de 6 mm',
  },
]

const PLATE_SIZE_OPTIONS = [
  {
    value: 'S',
    cols: 9,
    rows: 7,
    label: 'S',
    hint: 'Compact — ~9×7 trous',
  },
  {
    value: 'M',
    cols: 13,
    rows: 9,
    label: 'M',
    hint: 'Moyen — ~13×9 trous (défaut)',
  },
  {
    value: 'L',
    cols: 17,
    rows: 11,
    label: 'L',
    hint: 'Grand — ~17×11 trous',
  },
] as const

/** Compact inspector — only advanced print params (teeth/layout are on-canvas). */
export function Inspector({
  mode,
  gears,
  kit,
  module,
  selectedIndex,
  onModule,
  onThickness,
  onBore,
  onKit,
  onKitGrid,
}: Props) {
  if (mode !== 'ingenieur') return null

  const selected =
    selectedIndex >= 0
      ? (gears[selectedIndex] ?? gears[0])
      : (gears[0] ?? null)
  if (!selected) return null

  const nearest = (options: { value: number }[], current: number) =>
    options.reduce((best, opt) =>
      Math.abs(opt.value - current) < Math.abs(best.value - current)
        ? opt
        : best,
    ).value

  const plateSize =
    PLATE_SIZE_OPTIONS.find(
      (o) => o.cols === kit.gridCols && o.rows === kit.gridRows,
    )?.value ?? 'M'

  return (
    <aside className="inspector" aria-label="Réglages impression">
      <header>
        <h2>Impression</h2>
        <span className="inspector-chip">
          #{(selectedIndex >= 0 ? selectedIndex : 0) + 1} · {selected.teeth}d
        </span>
      </header>

      <p className="inspector-intro">
        Ces réglages changent les pièces que tu vas imprimer. Les dents et la
        place des engrenages se règlent directement sur le dessin.
      </p>

      <ChoiceChips
        label="Module — taille des dents"
        value={nearest(MODULE_OPTIONS, selected.module)}
        options={MODULE_OPTIONS}
        explain={CONCEPTS.module.text}
        onChange={onModule}
      />

      <ChoiceChips
        label="Épaisseur de la pièce"
        value={nearest(THICKNESS_OPTIONS, selected.thickness)}
        options={THICKNESS_OPTIONS}
        explain={CONCEPTS.epaisseur.text}
        onChange={onThickness}
      />

      <ChoiceChips
        label="Trou pour l’axe"
        value={nearest(BORE_OPTIONS, selected.boreDiameter)}
        options={BORE_OPTIONS}
        explain={CONCEPTS.alesage.text}
        onChange={onBore}
      />

      <Stepper
        label="Hauteur des broches"
        value={kit.axleHeight}
        min={8}
        max={20}
        step={1}
        explain={CONCEPTS.axes.text}
        onChange={(axleHeight) => onKit({ axleHeight })}
      />

      <div className="inspector-section">
        <div className="inspector-section-head">
          <span className="stepper-label">Plaque universelle</span>
          <button
            type="button"
            className={`chip ${kit.includePlate ? 'active' : ''}`}
            aria-pressed={kit.includePlate}
            title={CONCEPTS.plaque.text}
            onClick={() => onKit({ includePlate: !kit.includePlate })}
          >
            {kit.includePlate ? 'Dans le kit' : 'Sans plaque'}
          </button>
        </div>
        <p className="control-explain">{CONCEPTS.plaque.text}</p>

        {kit.includePlate && (
          <>
            <ChoiceChips
              label="Taille de la grille"
              value={plateSize}
              options={PLATE_SIZE_OPTIONS.map((o) => ({
                value: o.value,
                label: o.label,
                hint: o.hint,
              }))}
              explain={`Pas ${kit.gridPitch} mm (multiple du module ${module}) · ${kit.gridCols}×${kit.gridRows} trous.`}
              onChange={(size) => {
                const opt = PLATE_SIZE_OPTIONS.find((o) => o.value === size)
                if (opt) onKitGrid({ gridCols: opt.cols, gridRows: opt.rows })
              }}
            />
            <Stepper
              label="Épaisseur plaque"
              value={kit.plateThickness}
              min={2}
              max={6}
              step={0.5}
              onChange={(plateThickness) => onKit({ plateThickness })}
            />
            <Stepper
              label="Marge autour"
              value={kit.plateMargin}
              min={4}
              max={16}
              step={1}
              onChange={(plateMargin) => onKit({ plateMargin })}
            />
            <div className="inspector-info" title={CONCEPTS.grille.text}>
              <span className="inspector-info-label">Pas de grille</span>
              <p>
                {kit.gridPitch} mm — multiple du module ({module} mm) et assez
                grand pour des trous Ø{kit.holeDiameter} mm sans chevauchement.
              </p>
            </div>
          </>
        )}
      </div>

      <p className="hint">
        Astuce P1S : module {DEFAULT_GEAR.module}, trou Ø5 (alésage{' '}
        {DEFAULT_GEAR.boreDiameter} mm), PLA. La plaque est optionnelle — tu
        peux monter les engrenages autrement.
      </p>
    </aside>
  )
}
