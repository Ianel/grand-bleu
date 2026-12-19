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

## Phase 2 — Grande Barrière complète : validée par l'utilisateur le 2026-12-19

### Ce qui a été fait

- **Monde de 1 km²** (1024 m, zones de 64 m) : relief et placement de la flore générés dans un
  worker (`zone.worker.js`), construits par tranches d'environ 3 ms par image, déchargés derrière
  le plongeur. Deux niveaux de détail du relief, flore découpée en quadrants avec modèle simplifié
  au-delà de 6 m, shaders précompilés au chargement (plus de saccade de compilation).
- **Relief** : lagon (2-8 m) avec bandes de sable, platier, pente externe, tombant ondulé avec
  éperons (bord à z ≈ 233-258 m selon x, fond à 40 m et plus), 42 pinacles, 2 arches et
  4 surplombs en roche bosselée (`features.js`, avec collisions).
- **33 lieux nommés**, à 47-120 m les uns des autres : champ de bénitiers, herbier aux tortues,
  cité des anémones, jardin de tables, porites géants, station de nettoyage, arches, surplomb aux
  requins, corniche aux barbiers, pinacles du large… Le nom s'affiche à la première visite.
  Des petits lieux sans nom (pâtés, bosquets) complètent la carte : aucun point du récif n'est à
  plus de 90 m d'un lieu.
- **Faune** : poissons résidents autour de leur abri (demoiselles, anthias, poissons-clowns qui
  rentrent dans l'anémone, poissons-papillons), animés entièrement dans le shader ; 5 bancs ;
  **animaux remarquables** (`animalBrain.js`, testé) : 5 tortues vertes (broutent, se reposent,
  remontent respirer), un napoléon curieux qui vient voir un plongeur immobile, 4 requins gris qui
  patrouillent le tombant. Ils fuient un plongeur rapide, trop proche ou qui souffle fort.
- **Réactions** : les bénitiers rétractent leur manteau à moins de 2 m ; un rappel discret
  s'affiche si l'on heurte un corail vivant (au plus toutes les 90 s).
- **Son spatialisé** (HRTF, auditeur sur la tête) : crépitement du récif posé sur le corail
  autour du plongeur, perroquets qui croquent le corail (suivent leur banc), coque du bateau,
  déferlantes sur la crête du lagon. Tout est synthétisé une fois au démarrage.
- **Assets** : chargement par `assets/manifest.json` (un modèle remplace le procédural sans
  toucher au code ; fichier absent → procédural). Candidats CC0 et CC-BY listés dans
  `docs/ASSETS.md`. **Aucun n'a été téléchargé** : ils sont sur Sketchfab (compte requis).
- Outils : `tools/explore.mjs` (parcours long), nouvelles vues de lieux dans `tools/shots.mjs`.
- **Carte du récif** (lettre M sur tout clavier, reconnue par la lettre produite ; Select à la manette) : relief vu de dessus avec
  courbes de niveau tous les 10 m, lieux nommés (remplis une fois visités), flèche du plongeur
  orientée selon le regard, profondeur et lieu le plus proche. La nage continue carte ouverte ;
  la carte se ferme à la pause. Fond calculé une fois au chargement (~200 ms), dessus redessiné
  5 fois par seconde seulement quand elle est ouverte. Pas affichée en VR (prévu sur l'ordinateur
  de poignet, phase 3). Capture : `docs/capture-carte.png`.

### Critères (« 30 min d'exploration sans répétition gênante, sans saccade de chargement ni fuite de mémoire »)

- [x] **30 min d'exploration automatique** (`node tools/explore.mjs 30 3`, WebGPU, Chrome sans
      écran, 1280×720) : 5,4 km parcourus, les 33 lieux visités, 0 blocage, 0 erreur de console.
- [x] **Pas de fuite visible** : le nombre de géométries reste entre 79 et 118 et revient en
      arrière, les textures restent à 5, entre 12 et 16 zones chargées. Le tas JS passe de 30-45 Mo
      à 55-97 Mo pendant les 25 premières minutes, puis oscille sans croître (82 Mo à la fin).
      À surveiller sur une session plus longue.
- [~] **Saccades** : hors première minute, 0 à 11 images > 50 ms par minute (sur environ
      3 600), la pire à 100 ms. La première minute en a 15 (fin du chargement initial).
      Mesure sans écran : à confirmer à l'écran avec `?debug=1`.
- [~] **Répétition** : 33 lieux de caractère différent, mais les coraux restent procéduraux
      (2 variantes de forme par type et par zone). À juger en jouant.
- [x] 24 tests unitaires et `tools/controls.mjs` (29 commandes, dont la carte) passent sur WebGPU et WebGL 2.
- [x] Captures des deux backends, 17 vues chacune : 0 erreur de console
      (`docs/captures-phase2-*.jpg`).

### Mesures 1920×1080 (Chrome sans écran, HD 620, scène figée, `tools/bench.mjs`)

| | Basse | Moyenne | Haute |
|---|---|---|---|
| WebGPU | 50-56 img/s | 43-50 | 36-46 |
| WebGL 2 | 43-46 | 36-41 | 30-38 |

Draw calls 56-71, triangles 345-750 k : plus rapide qu'avant la phase 2, grâce au découpage
en quadrants et aux modèles simplifiés de loin. Le budget visé de 400 k triangles n'est tenu
qu'en qualité Basse.

### Choix faits (réversibles)

- Les requins sont des animaux individuels (patrouille du tombant), plus un banc de boids.
- Le chargeur d'assets ne remplace que la flore ; les animaux gardent leurs modèles procéduraux.
- Le bord du tombant ondule avec le bruit. Les lieux du bord ont été placés d'après une mesure
  de sa position (z ≈ 233-258 m).

### Limites connues (honnêtes)

- **Aucun asset externe** : modèles et sons restent procéduraux ou synthétisés (voir `docs/ASSETS.md`).
- **Son jamais écouté par moi** : vérifié seulement par la mesure (contexte audio actif, signal
  non nul, auditeur qui suit la tête). Volumes à régler à l'oreille.
- **Animations non vues en mouvement** : la rétraction des bénitiers et la respiration des tortues
  à la surface sont vérifiées par les tests et la compilation, pas à l'écran.
- Tortue schématique (carapace lisse, couleur peu lisible sous l'eau).
- Le parcours automatique se coinçait sous le surplomb aux requins. Un vrai joueur en sort
  sans peine (vérifié aux touches dans les 5 directions), mais l'endroit est étroit.
- Toujours pas testé : Quest 3, manette, écran réel.

## Journal

- Socle : git, CLAUDE.md, docs, Three.js r187 copié dans `vendor/three/`.
- Logique pure + 16 tests (`node --test "tests/*.test.js"`).
- Phase 1 : moteur, eau, récif procédural, banc, plongeur, son, VR minimale, outils de capture et de mesure.
- Retouches phase 1 : flore et faune enrichies, commandes fiabilisées, `tools/controls.mjs`.
- 2026-12-19 : phase 1 validée (stéréo Quest 3 et mesures à l'écran restent à confirmer par l'utilisateur).
- 2026-12-19 : phase 2 (zones, relief, lieux, animaux, son spatialisé, manifeste d'assets, carte) validée.
  Restent à confirmer par l'utilisateur : son à l'oreille, Quest 3, manette, modèles externes à télécharger.

## Prochaine étape

Phase 3 (à lancer sur demande) : équipement, combinaison ou non, corps visible, ordinateur au
poignet (y afficher la carte en VR), air, modes Détente et Réaliste, scooter, photo, carnet,
sauvegarde, menus.
