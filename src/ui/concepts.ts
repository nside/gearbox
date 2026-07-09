import type { Mode, PlacedGear } from '../gear/types'

export const MODE_INFO: Record<
  Mode,
  { label: string; blurb: string; lesson: string }
> = {
  decouverte: {
    label: 'Découverte',
    blurb: 'Joue avec 2 ou 3 engrenages',
    lesson:
      'L’engrenage moteur a une petite broche pour le tourner. Quand deux engrenages se touchent, ils tournent en sens inverse. Plus un engrenage a de dents, plus il tourne lentement.',
  },
  explorateur: {
    label: 'Explorateur',
    blurb: 'Change les dents et le parcours',
    lesson:
      'Le rapport de vitesse compare le premier et le dernier engrenage. Beaucoup de dents = plus de force, moins de vitesse.',
  },
  ingenieur: {
    label: 'Ingénieur',
    blurb: 'Prépare l’impression 3D',
    lesson:
      'Tu règles module, épaisseur et axes pour l’impression. La plaque à trous est optionnelle — active-la seulement si tu veux l’imprimer.',
  },
}

export function explainRatio(gears: PlacedGear[]): {
  short: string
  detail: string
} {
  if (gears.length < 2) {
    return {
      short: '1 engrenage',
      detail: 'Ajoute un deuxième engrenage pour voir un rapport de vitesse.',
    }
  }
  const first = gears[0]
  const last = gears[gears.length - 1]
  const abs = last.teeth / first.teeth
  const faster = last.teeth < first.teeth
  const pairs = gears.length - 1
  const direction =
    pairs % 2 === 1 ? 'sens inverse' : 'même sens'

  return {
    short: faster
      ? `×${(first.teeth / last.teeth).toFixed(1)} plus vite`
      : abs === 1
        ? 'même vitesse'
        : `×${abs.toFixed(1)} plus lent`,
    detail: faster
      ? `Le dernier (${last.teeth} dents) tourne plus vite que le premier (${first.teeth} dents), en ${direction}.`
      : abs === 1
        ? `Même nombre de dents : même vitesse, en ${direction}.`
        : `Le dernier (${last.teeth} dents) tourne plus lentement que le premier (${first.teeth} dents), en ${direction}. Plus de force, moins de vitesse.`,
  }
}

export function explainTeeth(teeth: number, isDriver: boolean): string {
  if (isDriver) {
    return `Moteur · ${teeth} dents — tourne-le avec la broche pour entraîner les autres.`
  }
  if (teeth <= 16) {
    return `${teeth} dents — petit et rapide quand il est entraîné par un plus grand.`
  }
  if (teeth <= 28) {
    return `${teeth} dents — taille moyenne, bon équilibre force / vitesse.`
  }
  return `${teeth} dents — grand et lent : il multiplie la force.`
}

export const CONCEPTS = {
  dents: {
    title: 'Dents',
    text: 'Les dents s’emboîtent pour transmettre le mouvement. Plus il y en a, plus l’engrenage est grand (à module égal).',
  },
  engrener: {
    title: 'S’engrener',
    text: 'Deux engrenages s’engrènent quand leurs dents se touchent sans forcer. Ici, on les place automatiquement à la bonne distance.',
  },
  rapport: {
    title: 'Rapport',
    text: 'Compare combien de tours fait le premier engrenage pour un tour du dernier. C’est le secret des vélos et des montres !',
  },
  module: {
    title: 'Module',
    text: 'Taille des dents en millimètres. Module 2 = dents d’environ 2 mm — idéal pour imprimer sur le P1S.',
  },
  epaisseur: {
    title: 'Épaisseur',
    text: 'Hauteur de l’engrenage sur l’imprimante. Plus c’est épais, plus c’est solide — 6 mm est un bon départ.',
  },
  alesage: {
    title: 'Trou / alésage',
    text: 'Le trou au centre pour l’axe. On le fait un peu plus grand que l’axe (ex. 5,2 mm pour un axe de 5 mm) pour qu’il tourne librement.',
  },
  plaque: {
    title: 'Plaque universelle',
    text: 'Optionnelle. Une plaque percée d’une grille de trous pour y planter les broches. Tu l’imprimes rarement — active-la seulement si tu en as besoin.',
  },
  axes: {
    title: 'Broches',
    text: 'Pièces amovibles : le pied s’enfonce dans un trou de la plaque, le haut sert d’axe à l’engrenage. Change de trou pour changer le parcours.',
  },
  grille: {
    title: 'Grille',
    text: 'Sans plaque, les engrenages se placent au pas du module (engrènement exact). Avec plaque, le pas est plus large pour que les trous ne se chevauchent pas.',
  },
  kit: {
    title: 'Kit',
    text: 'Fichiers STL et 3MF : engrenages + broche-manivelle + broches. La plaque universelle n’est ajoutée que si tu l’actives.',
  },
  manivelle: {
    title: 'Broche manivelle',
    text: 'Petite broche verticale sur le côté de l’engrenage moteur. Tu la tournes à la main, tout le train suit.',
  },
  marquage: {
    title: 'Marquage',
    text: 'Sur chaque engrenage : dents (D), module (M) et épaisseur (E) en relief — lisible après impression.',
  },
} as const

export type ConceptKey = keyof typeof CONCEPTS
