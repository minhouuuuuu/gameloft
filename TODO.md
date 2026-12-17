# TODO · Hearts Dragon pre-order site

## Assets à demander à Gameloft / à l'équipe

| Placeholder | Où | Ce qu'il faut |
|---|---|---|
| `dml-logo` | Header (`.ph--logo`) | Logo officiel Dragon Mania Legends (SVG de préférence, version sur fond clair) |
| `hearts-egg` HD | Hero (Hold to hatch), préchargeur | L'œuf fourni fait 205×219 px, il est flou sur écran Retina : il faut au moins 600 px de haut (PNG/WebP transparent) |
| `hearts-egg` fendu (optionnel) | Hold to hatch, préchargeur | Aujourd'hui la fente est simulée (deux moitiés découpées en zigzag). Une coquille cassée dessinée par l'équipe serait plus fidèle |
| `hearts-dragon` HD | Hero | Le rendu fait 605×800 et s'affiche jusqu'à ~600×800 px CSS : il faut une version ×2 (1210×1600) pour Retina |

## À faire valider par Gameloft

- [ ] Formulation des mentions légales du footer (© 2027 Gameloft…)
- [ ] Paliers 250 / 500 / 750 (`CAMPAIGN.milestones`), affichés comme « subject to Gameloft approval »
- [ ] Finitions proposées : glossy heart eyes, gold-glitter earring (`CAMPAIGN.figurine.finishes`)

## Technique

- [ ] Déploiement : ne publier que `index.html`, `css/`, `js/`, `assets/`. Le dossier `assets-hearts-dragon/` (dont `reference/`, popups officielles) ne doit jamais être mis en ligne
- [ ] Le bouton « Pre-order » du toast Hold to hatch ouvrira le drawer (étape 6)
- [ ] Brancher un vrai backend à la place de `js/store.js` (garder `getCount` / `addPreorder` / `subscribe`)
- [ ] Remplacer les liens stores `#` dans `CAMPAIGN.stores`
- [ ] Image Open Graph dédiée 1200×630 (aujourd'hui : rendu du dragon)

## Paramètres de test (URL)

- `?reset` : remet le compteur démo à la valeur de départ
- `?count=749` : force le compteur
- `?now=2027-02-14T23:59:30-08:00` : simule une autre date (compte à rebours, campagne terminée)
