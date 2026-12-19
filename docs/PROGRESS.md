# Avancement

## Contexte machine

- GPU de développement : **Intel HD Graphics 620** (Kaby Lake GT2, 24 EU, i5-7300U), lu sur la machine.
- Le Chrome sans écran (Playwright) utilise ce vrai GPU (ANGLE/Vulkan, Mesa ; WebGPU « intel gen-9 »),
  vérifié par `tools/shots.mjs`. Ses mesures sont indicatives, pas équivalentes à un navigateur à l'écran.
- Node 24, Chrome 159, `tools/node_modules/playwright-core` (outil de dev seulement).

## Phase 1 — prototype « on se sent sous l'eau » : terminée, en attente de validation

### Critères

- [x] Aucune erreur de console sur WebGPU et sur WebGL 2 (9 captures par backend + lancement normal
      avec nage, lampe, bulles et worker : 0 erreur).
- [x] Captures à 3, 10, 20 et 35 m, avec et sans lampe : `tools/out/{webgpu,webgl}/` (non versionné,
      régénérer avec `node tools/shots.mjs`).
- [~] Performance mesurée sur la HD 620 en navigateur **sans écran** (voir ci-dessous). À confirmer à l'écran
      avec `?debug=1`.
- [ ] Vue stéréo dans le Quest 3 : à tester par l'utilisateur.

### Mesures (Chrome sans écran, HD 620, scène figée, échelle de rendu fixée à 1)

| | Basse | Moyenne | Haute |
|---|---|---|---|
| WebGPU 1920×1080 | 43-44 img/s | 35-39 | 34-38 |
| WebGL 2 1920×1080 | 35-37 | 31 | 28-29 |
| WebGPU 1280×720 | 60 (plafond) | 60 | 57-60 |
| WebGL 2 1280×720 | 60 | 56-60 | 49-56 |

Draw calls 53-83, triangles 280-530 k. En jeu, l'échelle dynamique (0,5-1) vise 60 img/s.
Optimisation décisive : le relief évaluait 7 bruits de Perlin par pixel (~40 ms/image en 1080p) ;
remplacés par une texture de bruit (`src/world/noiseTexture.js`).

### Choix faits (réversibles)

- Rouge de l'absorption ramené de 0,35 à 0,27/m (moyenne 600-700 nm, eau claire) : à 0,35 tout était bleu dès 3 m.
- « Adaptation de l'œil » plafonnée (rouge ×1,8 max, vert ×1,12) dans le nœud d'eau : pas de post-traitement.
- Flottabilité **assistée par défaut** (le gilet se règle seul sans intention verticale) ; `?assist=0` pour la physique brute.
- Gilet : touches physiques `KeyQ`/`KeyE` (A/E en AZERTY, Q/E en QWERTY).
- Référence d'espace VR `local` (le casque démarre à la position du plongeur).
- Tests dans `tests/` (dossier non prévu par l'arborescence de la spéc.).
- Soleil de jour à l'azimut 25° pour éclairer la face du tombant tournée vers le large.

### Limites connues (honnêtes)

- **Paroi du tombant trop lisse** : c'est une carte de hauteur ; les surplombs et la vraie rugosité
  demandent des maillages ajoutés (prévu en phase 2). De loin, le tombant est surtout une silhouette bleue.
- Coraux procéduraux encore schématiques (corne-de-cerf en bâtons, rochers anguleux).
- Bord de la fenêtre de Snell un peu tacheté ; reflets de surface vus du dessus assez « plastique ».
- Pas encore de transition soignée à la ligne d'eau (bascule nette au passage de y = 0).
- Collisions : relief + sphères pour coraux massifs, tables, éponges, rochers (pas les gorgones).
- Son : synthétisé ; les clics du récif créent de petits nœuds Web Audio (allocations hors rendu).
- Pas d'ombres portées (prévues en qualité Haute plus tard).
- Mesure de qualité au lancement plafonnée par la fréquence de l'écran : sur cette machine en fenêtre 720p
  elle choisit « Moyenne », en 1080p probablement « Basse ».
- VR : jamais testée (pas de casque ici). Bascule WebGPU → WebGL écrite d'après le code de r187, non éprouvée.

## Journal

- Socle : git, CLAUDE.md, docs, Three.js r187 copié dans `vendor/three/`.
- Logique pure + 16 tests (`node --test "tests/*.test.js"`).
- Phase 1 : moteur, eau, récif procédural, banc, plongeur, son, VR minimale, outils de capture et de mesure.

## Prochaine étape

Phase 2 (après validation) : monde de 1 km², zones chargées en worker, assets, faune complète, points d'intérêt, son.
