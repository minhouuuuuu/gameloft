# TODO · Hearts Dragon pre-order site

## Assets à demander à Gameloft / à l'équipe

| Placeholder | Où | Ce qu'il faut |
|---|---|---|
| `dml-logo` | Header (`.ph--logo`) | Logo officiel Dragon Mania Legends (SVG de préférence, version sur fond clair) |
| `hearts-egg` HD | Hero (Hold to hatch), préchargeur | L'œuf fourni fait 205×219 px, il est flou sur écran Retina : il faut au moins 600 px de haut (PNG/WebP transparent) |
| `hearts-egg` fendu (optionnel) | Hold to hatch, préchargeur | Aujourd'hui la fente est simulée (deux moitiés découpées en zigzag). Une coquille cassée dessinée par l'équipe serait plus fidèle |
| `hearts-dragon-baby` HD | Hero (révélé après Hold to hatch), objectif | Le rendu fait 600×800 et s'affiche jusqu'à ~600×800 px CSS : il faut une version ×2 pour Retina |
| `box-render-habitat` | The Box (panneau 3, `.ph-tag`) | Rendu de la boîte en mode habitat. Panneaux 1, 2 et 4 : FAIT, boîte 3D montée à partir du gabarit de l'équipe (`assets/box/box-dieline.webp`, source `~/Downloads/cover dragon packaging.png`) ; la figurine qui sort est le rendu baby en attendant une photo de la vraie figurine |
| `ingame-event-screen` | Play (écran du téléphone) | Capture de l'événement Saint-Valentin in-game, autorisée à la publication (les `reference/ingame-*` ne doivent pas être publiées) |
| Yeux HD | Story (`assets/dragon/eyes/eye-b-*.png`, ~100 px) | Sprites des yeux en ≥ 600 px, avec un vrai regard vers la droite (aujourd'hui : miroir de la gauche) |
| Badges officiels des stores | Play, footer | Badges App Store / Google Play / Microsoft Store officiels (aujourd'hui : lignes texte) |

## À faire valider par Gameloft

- [ ] Formulation des mentions légales du footer (© 2027 Gameloft…)
- [ ] Paliers 250 / 500 / 750 (`CAMPAIGN.milestones`), affichés comme « subject to Gameloft approval »
- [ ] Finitions proposées : glossy heart eyes, gold-glitter earring (`CAMPAIGN.figurine.finishes`)
- [ ] FAQ : deux réponses marquées « Draft » / « Placeholder » (dates d'expédition, objectif non atteint)

## Technique

- [ ] Déploiement : ne publier que `index.html`, `css/`, `js/`, `assets/`. Le dossier `assets-hearts-dragon/` (dont `reference/`, popups officielles) ne doit jamais être mis en ligne
- [ ] Brancher un vrai backend à la place de `js/store.js` (garder `getCount` / `addPreorder` / `subscribe`)
- [ ] Remplacer les liens stores `#` dans `CAMPAIGN.stores`
- [ ] Image Open Graph dédiée 1200×630 (aujourd'hui : rendu du dragon)
- [ ] Images responsives (`srcset`) quand les rendus HD arriveront ; `cwebp` est dispo pour générer les tailles

## Paramètres de test (URL)

- `?reset` : remet le compteur démo à la valeur de départ
- `?count=749` : force le compteur
- `?intro` : rejoue le préchargeur (sinon il ne s'affiche qu'une fois par session)
- `?now=2027-02-14T23:59:30-08:00` : simule une autre date (compte à rebours, campagne terminée)
