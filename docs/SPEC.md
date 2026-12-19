# Grand Bleu : jeu de plongée sous-marine 3D (Three.js, sans build, VR Quest 3)

Tu es le développeur principal de ce jeu. Ce document est la spécification validée. Lis-le en entier avant d'écrire du code.

## 0. Façon de travailler

1. **Commence par** initialiser git, puis créer :
   - `CLAUDE.md` : les règles permanentes (section 2), l'arborescence, les commandes et les pièges connus, en moins de 150 lignes ;
   - `docs/SPEC.md` : une copie de ce document ;
   - `docs/PROGRESS.md` : l'état d'avancement, à tenir à jour pour qu'une nouvelle session puisse reprendre le travail.
2. **Réalise une seule phase à la fois** (section 12). À la fin de chaque phase : vérifie les critères, mets à jour `PROGRESS.md`, fais un commit, explique-moi comment tester, puis **arrête-toi et attends ma validation**.
3. Fais des commits petits et fréquents. Le jeu doit se lancer sans erreur à chaque commit.
4. Pour un détail réversible, choisis et signale ton choix. Pose-moi la question seulement si la réponse change l'architecture ou le gameplay.
5. Sois honnête : si un effet est décevant, une mesure mauvaise ou une chose non testée, dis-le. Ne déclare jamais « testé sur Quest » ou « 60 images/s » sans mesure réelle. C'est moi qui fais les tests sur casque.
6. Vérifie les API de Three.js dans les fichiers de `vendor/three/`, pas de mémoire : l'API WebGPU/TSL change presque à chaque version.

## 1. Vision

Simulation de plongée contemplative et réaliste, à la première personne : on voit à travers les yeux du plongeur. Exploration libre, sans combat ni score. La récompense est la découverte. Projet personnel, non commercial.

- Plateformes : navigateur de bureau d'abord, puis VR sur Meta Quest 3 (je possède le casque).
- Ma machine de développement a une **carte graphique Intel** : c'est la cible de performance de référence sur PC.
- Interface en français. Identifiants de code en anglais, commentaires en français.
- Quatre mondes : Grande Barrière de corail, Caraïbes, Hawaï, Nosy Be (Madagascar).

## 2. Règles non négociables

- **Vanilla JS, modules ES natifs, `importmap`.** Pas de bundler, pas de TypeScript, pas de framework, pas d'étape de build. Les fichiers du dépôt sont ceux servis au navigateur.
- **Pas de backend.** Hébergement statique uniquement. Aucune requête vers un CDN pendant le jeu.
- **Three.js r187 exactement** (`three@0.187.0`), copié dans `vendor/three/`. Pas de mise à jour sans mon accord.
- Le dossier `tools/` peut contenir des scripts Node ponctuels (préparation des assets, captures d'écran). Le jeu ne doit jamais en dépendre, et leurs résultats sont versionnés.
- **Assets gratuits uniquement**, avec licence vérifiée (section 10).
- **Pas de post-traitement indispensable.** L'aspect de l'eau est calculé dans les matériaux, pour fonctionner à l'identique en VR. Un effet plein écran n'est qu'un bonus, sur PC, en qualité élevée.
- Aucune allocation dans la boucle de rendu : réutiliser vecteurs, matrices et tableaux.
- Toute simulation dépend du temps écoulé (`delta` borné à 50 ms), jamais du nombre d'images.
- Unités : 1 unité = 1 mètre. `y = 0` est la surface, la profondeur vaut `-y`.

## 3. Socle technique

### Three.js
Récupère le paquet avec `npm pack three@0.187.0`, puis copie dans `vendor/three/` :
- `build/three.core.js`, `build/three.webgpu.js`, `build/three.tsl.js` (ils s'importent entre eux par chemins relatifs, garde-les ensemble) ;
- les modules utiles de `examples/jsm/`, dont `libs/basis/` et `libs/meshopt_decoder.module.js` ;
- le fichier `LICENSE`.

```html
<script type="importmap">
{ "imports": {
  "three": "./vendor/three/build/three.webgpu.js",
  "three/webgpu": "./vendor/three/build/three.webgpu.js",
  "three/tsl": "./vendor/three/build/three.tsl.js",
  "three/addons/": "./vendor/three/examples/jsm/"
} }
</script>
```

Ne charge jamais `three.module.js` en plus : cela créerait deux copies de Three.js.

### Rendu
- `WebGPURenderer` + matériaux nodaux + **TSL**. Pas de GLSL ni de `ShaderMaterial`.
- Le renderer bascule seul vers WebGL 2 si WebGPU manque. **Tout doit fonctionner sur les deux backends.** Prévois `?backend=webgl` (option `forceWebGL: true`) et teste les deux à chaque phase.
- N'utilise les compute shaders que pour des améliorations facultatives, avec un équivalent sans compute.
- `renderer.setAnimationLoop()`, jamais `requestAnimationFrame` (obligatoire pour WebXR). Utilise `Timer`, car `Clock` est déprécié.

### Pièges connus
- Les modules ES ne se chargent pas en `file://`. Serveur local : `npx serve` ou `python -m http.server 8080`. Documente-le dans le README.
- **L'`importmap` ne s'applique pas dans un Web Worker.** Les workers doivent être autonomes, sans import de Three.js.
- `SharedArrayBuffer` exige des en-têtes HTTP particuliers : évite-le, utilise des `ArrayBuffer` transférables.
- Le son et le verrouillage du pointeur exigent un geste de l'utilisateur.

## 4. Arborescence

```
index.html
CLAUDE.md  README.md  CREDITS.md
vendor/three/
src/
  main.js
  core/      engine, loop, quality, input, assets, events, debug
  player/    controller, buoyancy, gas, body, gear, camera
  ocean/     waterMedium, surface, caustics, lightShafts, particles, currents
  world/     terrain, chunks, scatter, collision, worldLoader
  fauna/     species, schools, behaviors, boids.worker.js
  worlds/    great-barrier-reef.js, caribbean.js, hawaii.js, nosy-be.js
  ui/        menus, diveComputer, logbook, settings
  audio/     audioEngine, ambience, breathing
  xr/        session, controllers, comfort, swimGestures
assets/      models, textures, audio, manifest.json
docs/        SPEC.md, PROGRESS.md, ASSETS.md
tools/
```

- Un monde est un **fichier de configuration** (relief, eau, lumière, végétation, faune, points d'intérêt, sons). Ajouter un monde ne doit pas modifier le moteur.
- La logique du joueur reçoit des **intentions** (`move`, `look`, `ascend`, `interact`…), jamais des touches. Clavier, manette et contrôleurs VR sont trois sources interchangeables.
- La caméra est enfant d'un objet `playerRig`. En VR, le casque pilote la caméra et le jeu ne déplace que le rig.

## 5. L'eau : la priorité visuelle

L'eau doit convaincre avant tout le reste.

1. **Absorption spectrale (Beer-Lambert), par canal**, fonction partagée par tous les matériaux :
   - trajet de la lumière = profondeur du point + distance point-caméra ;
   - `couleur = couleurObjet * exp(-absorption * trajet) + diffusion * (1 - exp(-attenuation * distance))` ;
   - valeurs de départ pour une eau claire, par mètre : rouge 0,35, vert 0,07, bleu 0,03, à ajuster par monde et à l'œil ;
   - la couleur de diffusion s'assombrit avec la profondeur et dépend de l'angle de vue (plus claire vers le haut).
2. **Lampe torche :** son trajet est court (lampe-objet-caméra), elle restitue donc les vraies couleurs en profondeur.
3. **Caustiques** animées, projetées sur le relief, les coraux et le corps du plongeur. Elles s'atténuent avec la profondeur et disparaissent vers 20 à 25 m.
4. **Surface vue du dessous :** vagues, fenêtre de Snell (demi-angle d'environ 48,6°), réflexion interne totale au-delà.
5. **Rayons de lumière :** géométrie additive légère, pas de ray marching plein écran.
6. **Particules en suspension** autour du joueur, recyclées, entraînées par le courant.
7. **Houle** près de la surface : mouvement oscillant du joueur, des algues et des gorgones, atténué avec la profondeur.
8. **Vue hors de l'eau** simple (ciel, horizon, bateau, côte lointaine) et transition crédible à la ligne d'eau.

La brume de l'eau limite la visibilité à 15-40 m selon le monde : **exploite-la** pour ne rien dessiner au-delà. C'est la principale source de performance du jeu.

## 6. Le plongeur

**Nage.** Inertie, traînée quadratique, déplacement dans la direction du regard. Vitesse de croisière d'environ 0,8 m/s, sprint d'environ 1,3 m/s. Scooter sous-marin : environ 2,5 m/s. Collisions par capsule contre le relief et des volumes simplifiés, avec glissement et sans blocage.

**Flottabilité.** Somme réelle des forces :
- poussée d'Archimède (eau de mer : 1025 kg/m³), poids, lest ;
- gilet dont le volume suit la loi de Boyle (pression en bar = 1 + profondeur / 10) ;
- compression du néoprène avec la profondeur ;
- poumons : inspirer fait légèrement monter, expirer légèrement descendre.

**Combinaison ou non**, choix fait avant la plongée :

| | Avec | Sans |
|---|---|---|
| Corps visible | Néoprène et gants | Bras et mains nus |
| Flottabilité | Forte en surface, diminue en profondeur | Plus stable, moins de lest |
| Froid | Lent | Plus rapide, consommation d'air accrue |
| Contact | Protégé | Égratignures, piqûres (effet visuel léger, pas de sang) |

**Air (mode Réaliste).** Bloc de 12 L à 200 bar. Consommation de base de 20 L/min en surface, multipliée par la pression ambiante et par un facteur d'effort. Réserve à 50 bar. À contrôler : environ 45 min à 10 m jusqu'à la réserve.

**Sécurité (mode Réaliste).** Profondeur maximale de 40 m, alerte au-delà de 9 m/min à la remontée, palier de 3 min à 5 m. Pas de mort violente : panne d'air = fondu au noir, retour au bateau et bilan. Affiche au premier lancement : « Ce jeu n'est pas un outil de formation à la plongée. »

**Deux modes :** **Détente** (air illimité, flottabilité assistée, aucune alerte) et **Réaliste** (tout est actif).

**Corps et interface.** Bras, mains, palmes et bord du masque visibles. Ordinateur de plongée **sur le poignet** : profondeur, air, durée, vitesse de remontée, température, cap. Aucun indicateur essentiel ne doit exister seulement en surimpression 2D.

**Commandes PC.** Déplacement par `event.code` (`KeyW/A/S/D`), pour fonctionner en AZERTY comme en QWERTY. Souris : regard. Espace / C : monter / descendre (pas Ctrl : `Ctrl+W` ferme l'onglet). Maj : sprint. A/E physiques : purger / gonfler le gilet. F : lampe. R : scooter. Clic gauche : interagir. Clic droit : appareil photo. Tab : ordinateur en gros plan. L : carnet. Échap : pause. Touches reconfigurables, manette prise en charge.

## 7. Les mondes

Chaque monde couvre **environ 1 km × 1 km** (1024 m, zones de 64 m). Les limites sont naturelles : courant croissant, grand bleu, hauts-fonds. Jamais de mur invisible brutal.

| Monde | Relief | Eau | Faune | Points forts |
|---|---|---|---|---|
| **Grande Barrière** | Lagon (2-8 m), jardins de corail, pinacles, tombant à 40 m et plus | Turquoise, visibilité 20-25 m, 26 °C | Poisson-clown et anémone, bénitier géant, napoléon, perroquet, requin de récif, tortue verte | Tombant, champ de bénitiers |
| **Caraïbes** | Plateau, sillons de sable, mur vertical | Très claire, visibilité 30-40 m, 28 °C | Raie aigle, requin nourrice, poisson-ange, barracuda, rascasse volante (invasive) | Épave colonisée, éponges géantes |
| **Hawaï** | Lave, arches, tunnels, peu de corail branchu | Bleu profond, visibilité 30 m, 25 °C | Chirurgien jaune, tortue verte, dauphin à long bec, phoque moine, raie manta | Tunnel de lave, **plongée de nuit avec les mantas** |
| **Nosy Be** | Récif frangeant, îlots, herbiers, grands fonds de sable | Verte à turquoise, plancton, visibilité 15-20 m, 27 °C | Requin-baleine, tortues verte et imbriquée, carangues, poisson-clown, raie à points bleus | Rencontre en pleine eau avec le requin-baleine, herbier à tortues |

Les espèces doivent correspondre à la région réelle. Vérifie-les avant de les ajouter et corrige ce tableau s'il contient une erreur.

**Génération**
- Relief à graine fixe : grandes formes dessinées dans la configuration (courbes, tombant, pinacles), puis bruit de détail. Le monde est identique à chaque partie.
- Une carte de hauteur ne permet ni surplomb ni grotte : arches, tunnels et surplombs sont des maillages ajoutés, avec leur propre collision.
- Génération des zones dans un worker, chargement progressif sans saccade visible, niveaux de détail.
- Végétation et coraux **en instances**, placés selon la profondeur, la pente et l'orientation, par groupes et par espèces dominantes. Un semis uniforme paraît faux.
- Points d'intérêt placés à la main, tous les 80 à 120 m, pour toujours inviter à continuer.

## 8. La faune

- **Bancs :** algorithme de boids dans un worker avec grille spatiale, rendu en instances. Nage animée dans le vertex shader (ondulation latérale ; verticale pour les dauphins ; battement d'ailes pour les raies).
- **Animaux remarquables :** machine à états (errer, se nourrir, se reposer, curieux, fuir, remonter respirer) et trajectoires lissées.
- **Réaction au joueur** selon la distance, la **vitesse**, la lampe et les bulles. Approcher lentement permet de rester près ; foncer fait fuir.
- Comportements signature : poisson-clown qui rentre dans l'anémone, poulpe qui change de couleur, tortue qui remonte respirer, mantas dans les faisceaux la nuit.
- Aucun animal ne traverse le relief, n'apparaît à vue ou ne tourne sur lui-même. Simulation simplifiée au-delà de la visibilité.
- **Corail fragile :** un contact l'abîme visuellement et l'ordinateur affiche un rappel discret.

## 9. Interface, carnet et son

- **Déroulé :** accueil, choix du monde, équipement et mode, heure (jour, fin de journée, nuit), bascule arrière depuis le bateau, plongée, remontée, bilan.
- Interface sobre et soignée, sans aspect « tableau de bord ».
- **Carnet :** espèces observées (regard maintenu ou photo), fiche courte et exacte, statistiques, photos. Sauvegarde en IndexedDB. Photos exportables.
- **Son (Web Audio, spatialisé) :** respiration du détendeur synchronisée avec les bulles et la flottabilité, crépitement du récif, houle, sons étouffés sous l'eau, baleines lointaines à Hawaï. Si aucun son libre ne convient, synthétise-le.
- **Réglages :** qualité, sensibilité, inversion Y, volumes, commandes, champ de vision, confort VR, réduction des mouvements.

## 10. Assets gratuits

Projet personnel : CC0, CC-BY et CC-BY-NC sont acceptés. Refuse les licences ND (modification interdite) et tout fichier sans licence explicite.

- **Pistes à vérifier :** collection de coraux 3D du Smithsonian (CC0), Poly Haven et ambientCG (textures), Sketchfab (filtrer par licence), Quaternius (animaux stylisés, en dernier recours), Freesound et NOAA (sons).
- Les coraux du Smithsonian sont des spécimens de musée : il faut les recolorer et réduire fortement leur nombre de triangles.
- **Vérifie la licence sur la page de chaque fichier**, pas sur celle du site.
- Si un téléchargement exige un compte (c'est le cas de Sketchfab), **ne contourne rien**. Ajoute le modèle à `docs/ASSETS.md` avec lien, licence et nom de fichier attendu. Je le télécharge et le dépose dans `assets/_sources/`, dossier ignoré par git.
- `CREDITS.md` : auteur, lien, licence et modifications pour chaque asset.
- **Ne reste jamais bloqué par un modèle manquant.** Crée d'abord une version procédurale correcte (coraux par croissance ramifiée, éponges, gorgones, corps de poissons profilés). `assets/manifest.json` associe chaque espèce à un modèle : remplacer le provisoire par le définitif ne doit pas toucher au code.
- **Préparation** dans `tools/` avec `@gltf-transform/cli` : simplification, 3 niveaux de détail, Meshopt, textures KTX2 de 1024 px au maximum (2048 pour un animal phare). Si l'outil KTX manque sur ma machine, utilise WebP et signale-le.
- Budget de téléchargement : moins de 60 Mo par monde, chargé à la demande.

## 11. Performance et tests

**Budgets de départ, à confirmer par des mesures**

| | PC Intel (référence) | Quest 3 |
|---|---|---|
| Objectif | 60 images/s en 1080p, échelle de rendu dynamique | 72 images/s stables (13,7 ms) |
| Minimum acceptable | 30 images/s en qualité basse | 72 |
| Draw calls | 200 | 150 |
| Triangles visibles | 400 000 | 500 000 |
| Textures en mémoire | 400 Mo | 400 Mo |

- Au début de la phase 1, demande-moi mon modèle exact de puce Intel (ou lis-le si tu es sur ma machine). Une UHD ancienne et une Arc n'ont pas du tout les mêmes capacités : ajuste les budgets et dis-le-moi.
- **Trois niveaux de qualité** (Basse, Moyenne, Haute), choisis par une courte mesure au lancement, plus une échelle de rendu dynamique de 0,5 à 1. La qualité Basse doit rester belle : réduis densité, distance et ombres avant de toucher à la couleur de l'eau.
- Ombres : une seule cascade autour du joueur, désactivée en Basse et en VR.
- Utilise instances, regroupement de géométries, textures atlas et culling par zone.

**Paramètres d'URL de débogage :** `?debug=1` (images/s, ms, draw calls, triangles, mémoire, backend), `?world=`, `?pos=x,y,z`, `?look=`, `?quality=`, `?backend=webgl`, `?time=` et `?freeze=1` (scène figée, reproductible).

**Vérification, à chaque étape visuelle**
- Script `tools/shots.mjs` (Playwright, outil de développement seulement) : captures de points fixes, erreurs de console comptées comme des échecs. **Regarde réellement les images** et corrige avant de me les présenter.
- Un navigateur sans écran utilise souvent un rendu logiciel : ses images/s ne valent rien. Mesure dans un vrai navigateur ou demande-moi les chiffres de `?debug=1`.
- Tests unitaires avec `node --test` pour la logique pure : flottabilité, air, absorption, génération déterministe, boids.

## 12. Phases

Arrête-toi à la fin de chacune.

### Phase 1 : prototype « on se sent sous l'eau »
Socle, eau complète (section 5), zone de 200 × 200 m de la Grande Barrière avec un tombant, nage et flottabilité simples, coraux et un banc de poissons procéduraux, lampe, respiration et bulles, mode débogage, bouton « Entrer en VR » minimal.
- [ ] Aucune erreur de console sur WebGPU et sur WebGL 2
- [ ] Captures à 3, 10, 20 et 35 m avec une évolution crédible des couleurs, et une capture avec et sans lampe
- [ ] Performance mesurée sur ma puce Intel
- [ ] Je vois la scène en stéréo dans le Quest 3 (c'est moi qui teste)

### Phase 2 : Grande Barrière complète
Monde de 1 km², chargement par zones, recherche et intégration des assets, faune complète avec comportements, points d'intérêt, son.
- [ ] 30 min d'exploration sans répétition gênante, sans saccade de chargement ni fuite de mémoire

### Phase 3 : la plongée
Équipement, combinaison ou non, corps visible, ordinateur au poignet, air, modes Détente et Réaliste, scooter, photo, carnet, sauvegarde, menus.
- [ ] Boucle complète de l'accueil au bilan, tests unitaires réussis

### Phase 4 : Caraïbes, Hawaï, Nosy Be
Un monde à la fois, avec arrêt après chacun. Hawaï inclut la plongée de nuit.
- [ ] Chaque monde se reconnaît sur une seule capture
- [ ] Aucune modification du moteur propre à un monde

### Phase 5 : finition
Réglages, accessibilité, optimisation, écran de chargement, README, déploiement statique en HTTPS.
- [ ] Objectifs PC atteints ou écart expliqué

### Phase 6 : VR complète
Contrôleurs, mains, ordinateur lisible au poignet, menus dans l'espace, nage par gestes des bras, options de confort.
- [ ] 72 images/s stables sur Quest 3, 20 min sans inconfort

## 13. Notes VR, à respecter dès la phase 1

- Le navigateur du Quest accepte WebGPU en WebXR depuis la version 156 (novembre 2026). **C'est récent : prévois que cela puisse échouer.**
- Dans r187, une session XR sur le backend WebGPU exige la fonctionnalité de session `"webgpu"`. Lis `XRManager` dans `three.webgpu.js` ainsi que `webxr/XRButton.js` et `webxr/VRButton.js`.
- Le repli vers WebGL est fourni par `examples/jsm/webxr/WebGLXRFallback.js` : il crée un **nouveau renderer**. Le moteur doit donc pouvoir remplacer son renderer en cours de route, sans référence conservée ailleurs.
- Compare les deux backends sur le casque à la phase 1 et garde le plus stable pour la VR.
- **Test sur casque :** WebXR exige HTTPS ou `localhost`. Le plus simple est de brancher le Quest en USB (mode développeur), de lancer `adb reverse tcp:8080 tcp:8080`, puis d'ouvrir `http://localhost:8080` dans le casque. Débogage par `chrome://inspect`. Donne-moi ces étapes pas à pas.
- **Confort :** accélérations douces, aucune rotation ni secousse de caméra imposée, houle réduite, rotation par paliers par défaut, vignettage réglable. Pas de tangage du rig.
- Utilise le rendu fovéal et l'échelle de framebuffer avant de réduire le contenu.

## 14. À éviter

- Brouillard uniforme à la place de l'absorption par canal : c'est ce qui trahit un faux océan.
- Couleurs saturées à 30 m sans lampe.
- Coraux semés au hasard, poissons en ligne droite, animaux identiques et synchronisés.
- Sol plat et vide entre deux zones intéressantes.
- Fichier unique géant : vise moins de 400 lignes par module.
- Fonctions à moitié finies présentées comme terminées.

## Pour commencer

1. Résume en 10 lignes au maximum ce que tu as compris et signale toute contradiction ou tout risque.
2. Demande-moi mon modèle de puce Intel si tu ne peux pas le lire.
3. Crée le socle (section 0), puis réalise **la phase 1 uniquement**.
