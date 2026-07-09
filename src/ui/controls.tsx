interface StepperProps {
  label: string
  value: number
  unit?: string
  min: number
  max: number
  step: number
  explain?: string
  format?: (n: number) => string
  onChange: (value: number) => void
}

function clampStep(value: number, min: number, max: number, step: number) {
  const rounded = Math.round(value / step) * step
  const precision = step < 1 ? Math.round(-Math.log10(step)) : 0
  const fixed = Number(rounded.toFixed(precision))
  return Math.min(max, Math.max(min, fixed))
}

export function Stepper({
  label,
  value,
  unit = 'mm',
  min,
  max,
  step,
  explain,
  format = (n) => (step < 1 ? n.toFixed(1) : String(n)),
  onChange,
}: StepperProps) {
  const dec = () => onChange(clampStep(value - step, min, max, step))
  const inc = () => onChange(clampStep(value + step, min, max, step))

  return (
    <div className="stepper">
      <span className="stepper-label">{label}</span>
      <div className="stepper-controls">
        <button
          type="button"
          className="stepper-btn"
          aria-label={`Diminuer ${label}`}
          disabled={value <= min}
          onClick={dec}
        >
          −
        </button>
        <div className="stepper-value" aria-live="polite">
          <strong>{format(value)}</strong>
          {unit && <span>{unit}</span>}
        </div>
        <button
          type="button"
          className="stepper-btn"
          aria-label={`Augmenter ${label}`}
          disabled={value >= max}
          onClick={inc}
        >
          +
        </button>
      </div>
      {explain && <p className="control-explain">{explain}</p>}
    </div>
  )
}

interface ChoiceChipsProps<T extends string | number> {
  label: string
  value: T
  options: { value: T; label: string; hint?: string }[]
  explain?: string
  onChange: (value: T) => void
}

export function ChoiceChips<T extends string | number>({
  label,
  value,
  options,
  explain,
  onChange,
}: ChoiceChipsProps<T>) {
  const active = options.find((o) => o.value === value)

  return (
    <div className="choice-chips" role="group" aria-label={label}>
      <span className="stepper-label">{label}</span>
      <div className="chip-row">
        {options.map((opt) => (
          <button
            key={String(opt.value)}
            type="button"
            className={`chip ${opt.value === value ? 'active' : ''}`}
            aria-pressed={opt.value === value}
            title={opt.hint}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {explain && <p className="control-explain">{explain}</p>}
      {active?.hint && (
        <p className="control-choice-hint">{active.hint}</p>
      )}
    </div>
  )
}
