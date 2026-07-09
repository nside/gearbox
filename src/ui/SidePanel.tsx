import type { KitSettings, Mode, PlacedGear } from '../gear/types'
import { DEFAULT_GEAR } from '../gear/types'
import { CONCEPTS } from './concepts'
import { ChoiceChips, Stepper } from './controls'

interface Props {
  mode: Mode
  gears: PlacedGear[]
  kit: KitSettings
  selectedIndex: number
  onModule: (module: number) => void
  onThickness: (thickness: number) => void
  onBore: (bore: number) => void
  onKit: (kit: Partial<KitSettings>) => void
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

/** Compact inspector — only advanced print params (teeth/layout are on-canvas). */
export function Inspector({
  mode,
  gears,
  kit,
  selectedIndex,
  onModule,
  onThickness,
  onBore,
  onKit,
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

      <div className="inspector-info" title={CONCEPTS.grille.text}>
        <span className="inspector-info-label">Grille universelle</span>
        <p>
          Pas = module ({kit.gridPitch} mm) · {kit.gridCols}×{kit.gridRows}{' '}
          trous. Le pas suit le module pour que les engrenages qui s’engrènent
          tombent pile sur des trous. Place les broches où tu veux.
        </p>
      </div>

      <p className="hint">
        Astuce P1S : module {DEFAULT_GEAR.module}, trou Ø5 (alésage{' '}
        {DEFAULT_GEAR.boreDiameter} mm), PLA. Imprime la plaque une fois,
        réutilise-la avec de nouvelles broches.
      </p>
    </aside>
  )
}
