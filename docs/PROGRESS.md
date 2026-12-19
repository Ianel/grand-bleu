# Avancement

## Contexte machine

- GPU de développement : **Intel HD Graphics 620** (Kaby Lake GT2, 24 EU, i5-7300U), lu sur la machine.
- Le Chrome sans écran (Playwright) utilise ce vrai GPU (ANGLE/Vulkan, Mesa ; WebGPU « intel gen-9 »),
  vérifié par `tools/shots.mjs`. Ses mesures sont indicatives, pas équivalentes à un navigateur à l'écran.
- Node 24, Chrome 159, `tools/node_modules/playwright-core` (outil de dev seulement).

## Phase 1 — prototype « on se sent sous l'eau » : validée par l'utilisateur le 2026-12-19

### Retouches demandées (plus de faune et de flore, joueur au milieu ; commandes fiables)

- Flore : coraux cuir, coraux mous arborescents (paroi), anémones, bénitiers, herbiers sur le sable
  (`src/world/floraGeometry.js`) ; « jardin » plus dense devant le départ (`scatter.garden`).
- Faune : 10 bancs, 9 espèces de la Grande Barrière (fusiliers ×2, Pterocaesio tile, demoiselles
  bleu-vert, barbiers, poissons-clowns de la Barrière dans les anémones, poissons-papillons par paires,
  perroquets, nasons, 2 requins gris de récif). Comportement par espèce (`behavior`), abris
  (`homesFrom` : colonies de flore), errance des solitaires, **banc compagnon** (`escort`) qui se tient
  devant le plongeur entre 2 et 20 m. Peur réduite : on nage au milieu des bancs.
- Commandes : regard au glisser si le pointeur n'est pas capturé ; Échap libère le pointeur et met en
  pause dans tous les cas ; plongeur figé en pause et sur l'accueil ; messages de retour (lampe, gilet,
  commandes de phase 3). Nage par vitesse cible (réponse ≈ 0,5 s, glisse ≈ 2,5 s) : avant, inverser
  la marche prenait plus de 2 s.
- `tools/controls.mjs` : 28 vérifications (toutes les touches, souris, pause, reprise) sur WebGPU et
  WebGL 2 : toutes passent. Manette et VR non testées (pas de matériel).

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

Après les retouches (plus de flore et de faune), même protocole en 1920×1080 :

| | Basse | Moyenne | Haute |
|---|---|---|---|
| WebGPU 1920×1080 | 35-39 img/s | 30-33 | 29-30 |
| WebGL 2 1920×1080 | 29-31 | 24-27 | 21-25 |

Draw calls 91-135, triangles 460-870 k : environ 15 % plus lent qu'avant les ajouts.
Le relief, les coraux branchus (~230 k triangles visibles au départ) et les gorgones dominent.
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
- Retouches phase 1 : flore et faune enrichies, commandes fiabilisées, `tools/controls.mjs`.
- 2026-12-19 : phase 1 validée (stéréo Quest 3 et mesures à l'écran restent à confirmer par l'utilisateur).

## Prochaine étape

Phase 2 (à lancer sur demande) : monde de 1 km², zones chargées en worker, assets, faune complète, points d'intérêt, son.
