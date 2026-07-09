# Atelier d'engrenages

App web locale (français) pour composer des trains d'engrenages, les simuler, et exporter un kit imprimable (STL + 3MF) pour Bambu Studio / P1S.

## Démo

https://2ni.net/gearbox/  
(aussi via https://nside.github.io/gearbox/)

## Démarrer

```bash
npm install
npm run dev
```

Ouvre l'URL affichée (souvent `http://localhost:5173`).

## Modes

- **Découverte** — 2 engrenages, gros bouton « Tourne ! », export kit
- **Explorateur** — ajouter/retirer, régler les dents, voir le rapport
- **Ingénieur** — module, épaisseur, alésage, plaque

## Export

**Imprimer le kit** télécharge `kit-engrenages.zip` avec :

- `engrenage-N-Xdents.stl` / `.3mf`
- `plaque-universelle.stl` / `.3mf` — grille de trous, réutilisable
- `broches-xN.stl` / `.3mf` — broches amovibles (une par engrenage + rechange)
- `broche.stl` — une broche seule

Imprime la plaque une fois. Pour chaque nouveau train, place les broches dans les trous voulus, enfile les engrenages.

## Licence

[MIT](LICENSE) © 2026 nside
