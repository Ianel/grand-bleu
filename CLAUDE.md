# Grand Bleu — règles du projet

Jeu de plongée contemplatif en 3D (Three.js r187, WebGPU + repli WebGL 2, VR Quest 3).
Spécification validée : `docs/SPEC.md`. État d'avancement : `docs/PROGRESS.md` (à lire en premier).

## Règles permanentes (non négociables)

- Vanilla JS, modules ES natifs, `importmap`. Pas de bundler, TypeScript, framework ni build.
  Les fichiers du dépôt sont ceux servis au navigateur.
- Pas de backend, hébergement statique, aucune requête CDN pendant le jeu.
- Three.js **r187 exactement** (`three@0.187.0`) dans `vendor/three/`. Pas de mise à jour sans accord.
- `tools/` : scripts Node ponctuels (assets, captures). Le jeu n'en dépend jamais.
- Assets gratuits à licence vérifiée par fichier (CC0, CC-BY, CC-BY-NC ; jamais ND ni sans licence).
- Pas de post-traitement indispensable : l'eau est calculée dans les matériaux (identique en VR).
- Aucune allocation dans la boucle de rendu : réutiliser vecteurs, matrices, tableaux.
- Simulation dépendante du temps (`delta` borné à 50 ms), jamais du nombre d'images.
- 1 unité = 1 m. `y = 0` = surface. Profondeur = `-y`.
- Interface en français, identifiants en anglais, commentaires en français.
- Modules < 400 lignes.
- TSL et matériaux nodaux uniquement (pas de GLSL ni `ShaderMaterial`).
- `renderer.setAnimationLoop()` uniquement (jamais `requestAnimationFrame`), `Timer` (pas `Clock`).
- La logique joueur reçoit des **intentions** (`move`, `look`, `ascend`…), jamais des touches.
- Caméra enfant de `playerRig`. En VR, on ne déplace que le rig.
- Un monde = un fichier de config dans `src/worlds/`. Ajouter un monde ne modifie pas le moteur.
- Vérifier les API Three.js dans `vendor/three/`, jamais de mémoire.
- Une phase à la fois ; à la fin : critères, `PROGRESS.md`, commit, instructions de test, **arrêt**.
- Honnêteté : ne jamais annoncer une mesure ou un test qui n'a pas été fait.

## Arborescence

```
index.html            point d'entrée, importmap
vendor/three/         r187 : build/three.{core,webgpu,tsl}.js + examples/jsm (sous-ensemble)
src/main.js           démarrage, déroulé des écrans, boucle
src/game/             world (construction de la scène), dive (mise à l'eau, air, fin), sound,
                      preferences (réglages appliqués au jeu),
                      contact (corail abîmé), observe (espèces, photo), store (IndexedDB)
src/dive/             air, safety, thermal, record, sightings (JS pur, testés)
src/core/             engine (renderer remplaçable), loop, quality, input, debug, params, rng,
                      settings (réglages du joueur, JS pur, testé)
src/player/           controller (nage), buoyancy (forces), breathing, bubbles, body (bras, palmes,
                      masque), wristComputer (ordinateur au poignet), scooter
src/ui/               screens (accueil… bilan), settings (écran Réglages), logbook (carnet), toast,
                      map (carte), style.css
src/ocean/            absorption (JS pur), waterMedium (TSL), lighting, surface, caustics,
                      lightShafts, particles, currents (houle)
src/world/            noise, heightfield, terrainMesh, placement, floraTypes (JS pur, testés),
                      zone.worker.js, zones (chargement par zones de 64 m), flora, terrain,
                      coralGeometry, floraGeometry, features (arches, surplombs, épaves), lavaTube
                      (tunnel), lightSpots (projecteurs de nuit, plancton), assets (manifeste de
                      modèles), boat, coralDamage (corail abîmé au contact)
src/fauna/            boidsCore, animalBrain (JS pur), boids.worker.js, fishGeometry, schools,
                      residents (poissons d'abri, animés en shader), animals, animalModels,
                      mammalModels (dauphin, phoque)
src/worlds/           great-barrier-reef.js, caribbean.js, hawaii.js, nosy-be.js (config, fiches), catalog.js (menu)
src/audio/            audioEngine, ambience (houle), breathing, spatial (sons localisés HRTF)
src/xr/               session (bouton VR + repli WebGL), controllers (boutons), vrRig (mains sur les
                      manettes, nage par gestes), swimGestures (JS pur, testé), comfort (vignettage),
                      vrMenu (écrans HTML redessinés en panneaux), fpsMeter
tests/                tests `node --test` (logique pure)
tools/                serve.mjs, shots.mjs, bench.mjs, controls.mjs, explore.mjs, loop.mjs, settings.mjs
                      (Playwright, dev), dist.mjs (dossier à mettre en ligne)
docs/                 SPEC.md, PROGRESS.md, ASSETS.md
```

## Commandes

```bash
python3 -m http.server 8080          # ou : node tools/serve.mjs
node --test "tests/*.test.js"                  # tests unitaires
node tools/shots.mjs [webgpu|webgl|all] [filtre]   # captures, lance son propre serveur
node tools/bench.mjs 1920 1080                      # mesures (après cd tools && npm install)
node tools/controls.mjs [webgpu|webgl|all]          # vérifie chaque commande dans le vrai jeu
node tools/explore.mjs [minutes] [m/s] [webgpu|webgl] # parcours long : saccades, mémoire
node tools/loop.mjs [webgpu|webgl|all]              # boucle complète accueil → bilan → carnet
node tools/settings.mjs [webgpu|webgl]              # écran Réglages dans le vrai jeu
node tools/fps.mjs [webgpu|webgl] [qualité]         # img/s et échelle dynamique en jeu réel
node tools/dist.mjs                                 # dist/ à mettre en ligne (hébergement statique)
node tools/vrcheck.mjs                              # VR dans un Quest 3 émulé (IWER, dev seulement)
```

URL : `http://localhost:8080/?debug=1`. Paramètres : `debug=1`, `world=`, `pos=x,y,z`,
`look=yaw,pitch` (degrés), `quality=low|medium|high`, `backend=webgl`, `time=day|dusk|night`,
`freeze=1`, `lamp=1`, `autostart=1` (saute l'écran d'accueil, pour les captures), `mode=realistic`,
`suit=0`.

## Pièges connus

- Modules ES ne marchent pas en `file://` : toujours un serveur local.
- L'`importmap` ne s'applique pas aux Web Workers : workers autonomes, sans import Three.js.
- Pas de `SharedArrayBuffer` : `ArrayBuffer` transférables.
- Son et pointer lock exigent un geste utilisateur.
- Ne jamais charger `three.module.js` (double copie de Three.js).
- L'eau : `scene.fogNode` (nœud TSL personnalisé, `src/ocean/waterMedium.js`) applique
  l'absorption caméra-objet par canal à **tous** les matériaux ayant `fog = true`.
  Le trajet surface→objet est appliqué dans le `colorNode` des lumières soleil/ambiante
  (`light.colorNode`, lu par `AnalyticLightNode` en r187). La lampe ne subit que son propre trajet.
  Un matériau qui gère lui-même l'eau (rayons, bulles additives) doit mettre `fog = false`.
- Si `light.colorNode` est défini, `light.intensity` est ignorée : l'intensité est dans le nœud.
- Changer le nombre de lumières recompile les shaders : on éteint la lampe par intensité 0.
- XR WebGPU (r187) exige la feature de session `"webgpu"` ; sinon on bascule sur un renderer
  WebGL neuf (`src/xr/session.js`). Personne ne doit garder de référence au renderer :
  passer par `engine.renderer`.
- Temps des shaders : uniform `gameTime` (`src/core/loop.js`), pas le nœud `time` de TSL
  (sinon `?freeze=1` ne fige pas la scène).
- r187 : instanciation appliquée **avant** `positionNode` (NodeMaterial.setupPosition). Pour
  déformer dans le repère de l'objet instancié, surcharger `setupPosition` (voir FishMaterial).
- r187 : pour une `SpotLight`, `colorNode` est un projecteur `Fn(coord)` multiplié par couleur ×
  intensité (SpotLightNode.setupDirect) — pas une couleur comme pour les autres lumières.
- `mx_noise_float` est très cher sur Intel HD 620 (~6 ms par appel plein écran en 1080p) :
  utiliser `getNoiseTexture()` (`src/world/noiseTexture.js`).
- Chrome sans écran sur cette machine : vrai GPU (ANGLE/Vulkan), mais composition différente.
  Les mesures restent indicatives ; vérifier à l'écran avec `?debug=1`.
- `tools/serve.mjs` : chemins via `fileURLToPath` (le dossier contient un espace).
- Monde en zones de 64 m (`src/world/zones.js`) : générées en worker, construites par tranches
  de ~3 ms ; `geometry.dispose()` libère **tous** les attributs présents, y compris l'index et les
  attributs partagés : les détacher avant (voir `zones.js`, `residents.js`).
- Lieux d'intérêt, jardins, pinacles et formes : dérivés de la liste `POIS` du monde.
- GPU de référence : Intel HD Graphics 620 (Kaby Lake GT2, 24 EU). Très modeste.
- Photo : copier le canevas **juste après** `renderer.render()` (même tâche, `loop.onFrame`),
  sinon l'image WebGPU est déjà présentée et la copie est noire.
- Résidents : `zone.residents` (maillages par zone, attribut `home`) ; bancs : `school.<espèce>` ;
  animaux : `animals.list` (avec `species`). L'observation lit ces trois sources.
- Ajouter un monde : `src/worlds/<id>.js` + `available: true` dans `catalog.js`. Tout ce qui varie
  passe par la config : palettes en ligne, `scale` par type de flore, `terrain.grooves` (sillons),
  `terrain.colors`, `terrain.tubes` (tunnels : fond assombri et aplani), jardins `clear`
  (clairières), `mapLabels`, `lightSpots` (projecteurs de nuit), animaux = archétype (`kind`) +
  réglages (`tune`, dont `feeder` : boucles sous les lumières la nuit) + modèle (`model`: turtle,
  ray, fish, dolphin, seal ; `shape` de la raie : manta) + `flap` + `pod` (groupe qui suit un
  meneur) ; couleurs du modèle (`colors` : taches `spots` des poissons, carapace des tortues).
  `water.plankton` (multiplie la neige marine), `islets` (îlots à l'horizon), `color` des formes.
  Sons : `boat`, `surf`, `crunch`, `whale`. `tests/worlds.test.js` vérifie le contrat.
- Monde chargé : `?world=`, sinon le dernier choisi (préférences), sinon le premier. Changer de
  monde dans les écrans recharge la page (`switchWorld`) et rouvre l'équipement.
- Quadrilatères face caméra (particules, plancton) : `right = cross( dir, haut )`, `up = cross( right,
  dir )` (dir = caméra → point). L'ordre inverse donne une face arrière, éliminée sans erreur.
- L'eau diffuse la lumière du jour partout : une paroi à l'ombre (intérieur d'un tunnel) met
  `fog = false` et `outputNode = shadedWaterFog( lumière )` ; `water.enclosed` éteint la diffusion
  autour d'un plongeur sous une voûte (`hf.enclosed`, mis à jour dans la boucle).
- Réglages : `src/core/settings.js` (lecture, nettoyage) → `src/game/preferences.js` (application à
  chaud). Un élément d'interface qui garde le focus caché serait activé par Espace : `screens.hide()`
  le libère. Les libellés de touches passent par `navigator.keyboard.getLayoutMap()` (AZERTY).
- `PointLight.colorNode` est une couleur (× atténuation de distance) : l'intensité y est portée
  (`lightSpots.js`), avec l'absorption lumière → objet.
- VR émulée (`tools/vr.mjs`, IWER) : espace de référence « local » (origine à la tête, pas au sol) ;
  son framebuffer XR est `null`, corrigé dans l'outil seulement. Le vrai Quest reste à tester.
- VR : les manettes (`getController`, `getControllerGrip`) doivent exister **avant** `setSession`,
  sinon leur connexion n'est pas annoncée (`onBeforeStart` dans `session.js`).
- Menus VR : `vrMenu.js` relit l'écran HTML visible et clique le vrai bouton : un nouvel écran
  marche en VR sans code en plus (sauf carnet et réglages complets, exclus).
