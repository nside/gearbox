import { CONCEPTS, type ConceptKey } from './concepts'

interface Props {
  concept: ConceptKey
  /** Compact inline tip under a control */
  compact?: boolean
}

export function ConceptTip({ concept, compact = false }: Props) {
  const c = CONCEPTS[concept]
  return (
    <p className={`concept-tip ${compact ? 'compact' : ''}`}>
      {!compact && <strong>{c.title} · </strong>}
      {c.text}
    </p>
  )
}

interface LessonBannerProps {
  title: string
  text: string
}

export function LessonBanner({ title, text }: LessonBannerProps) {
  return (
    <aside className="lesson-banner" aria-live="polite">
      <span className="lesson-kicker">Le savais-tu ?</span>
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
    </aside>
  )
}
