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

## Phase 3 — équipement, plongée complète, carnet : validée par l'utilisateur le 2026-12-19

### Ce qui a été fait

- **Déroulé** (`src/ui/screens.js`, `src/main.js`) : accueil → choix du monde (Grande Barrière ;
  les autres mondes sont annoncés « bientôt ») → équipement (combinaison ou non, Détente ou
  Réaliste, jour / fin de journée / nuit) → avertissement au premier lancement (« Ce jeu n'est
  pas un outil de formation à la plongée. ») → mise à l'eau → plongée → bilan. Choix mémorisés.
  `main.js` découpé : `src/game/world.js` (scène), `sound.js`, `dive.js`.
- **Mise à l'eau** : bascule arrière depuis le bord du bateau (2,4 s ; directe en VR).
  **Retour** : près de l'échelle en surface, « Clic gauche : remonter à bord ». Échap → pause →
  « Finir la plongée ». Panne d'air : fondu au noir, l'équipage vous ramène, bilan.
- **Modes** : Détente (air illimité, gilet assisté, aucune alerte) ; Réaliste (bloc 12 L à 200 bar,
  20 L/min en surface × pression × effort, réserve à 50 bar, 40 m max., alerte au-delà de
  9 m/min, palier de 3 min à 5 m après 10 m, froid). Logique pure testée dans `src/dive/`.
- **Combinaison** : avec (néoprène, gants, forte flottabilité en surface) ; sans (bras nus, moins
  de plomb, froid plus vite, plus d'air consommé, égratignure au contact du corail : léger voile
  rouge sur les bords, sans sang).
- **Corps visible** (`src/player/body.js`) : avant-bras, mains (gantées ou nues), lampe en main
  droite, torse, jambes et palmes qui battent selon la vitesse, bord du masque.
- **Ordinateur au poignet** (`src/player/wristComputer.js`) : profondeur, durée, air (bar et
  jauge), flèches de vitesse de remontée, température, cap ; alertes clignotantes, palier avec
  décompte, réserve, rappels discrets (corail). Tab : le bras l'amène devant les yeux.
  Tout ce qui est essentiel y figure (pas seulement en 2D).
- **Corail fragile** (`src/world/coralDamage.js`) : la colonie heurtée pâlit et le reste ;
  rappel sur l'ordinateur ; nombre de colonies abîmées au bilan. La roche n'est pas abîmée.
- **Scooter** (R) : 2,5 m/s, effort faible, hélice, bourdonnement.
- **Espèces** : 11 fiches courtes (taille max., 2–3 faits sûrs ; statut UICN seulement pour les
  trois espèces menacées : tortue verte, napoléon, requin gris de récif — « En danger »).
  Observation par regard soutenu (1,5 s, cône de 9°, portée selon la taille) ou par photo.
- **Photo** (clic droit) : sans bras ni masque, JPEG 1280 px, éclair ; espèce cadrée enregistrée.
- **Carnet** (L, ou bouton Carnet) : espèces observées et inconnues, plongées et statistiques,
  photos exportables (une à une ou toutes). Sauvegarde IndexedDB (repli en mémoire si absente).

### Critères (« boucle complète de l'accueil au bilan, tests unitaires réussis »)

- Tests unitaires : **40/40** (`node --test "tests/*.test.js"`).
- Boucle complète dans le vrai jeu, WebGPU et WebGL 2 (`node tools/loop.mjs all`) : avertissement
  au premier lancement, départ assis sur le bateau, bascule jusque sous l'eau, invitation à
  l'échelle, clic → bilan (durée, profondeurs, distance) ; nouvelle plongée en Réaliste sans
  avertissement répété, réserve signalée, panne d'air → fondu → bilan « Panne d'air » ; carnet
  avec 2 plongées, toujours là après rechargement. **Tout réussit.** (La panne d'air est
  accélérée en forçant la pression du bloc : 45 min réelles seraient trop longues.)
- Commandes (`node tools/controls.mjs all`) : toutes répondent, dont R (scooter), Tab (gros plan),
  L (carnet ouvert puis refermé).
- Vérifié par script, WebGPU et WebGL : regard soutenu sur un banc → « Nouvelle espèce : Fusilier
  néon » ; photo non noire (1280 × 720), fichier exporté ; scooter à 2,33 m/s après 4 s ; colonie
  pâlie au contact, voile d'égratignure sans combinaison.
- Captures : 17 vues sur les deux backends, aucune erreur de console.

### Mesures (1920 × 1080, Chrome sans écran, HD 620, scène figée)

- `tools/bench.mjs` aujourd'hui : WebGL basse 37–40 img/s, moyenne 32–37, haute 29–32.
  C'est moins qu'en phase 2, mais la machine aussi mesure moins aujourd'hui : la version de fin
  de phase 2, relancée côte à côte au même endroit, donne 25,5 ms (WebGL) contre 26,7 ms pour la
  phase 3, et 19–21 ms contre 21–22 ms en WebGPU. Le surcoût de la phase 3 est d'environ 1 ms ;
  le corps visible seul coûte moins de 1 ms.

### Choix faits (réversibles)

- Pas de 2D pour l'essentiel : les messages (toasts) doublent l'ordinateur, ils ne le remplacent pas.
- Observation sans test d'occlusion (un poisson derrière un rocher peut compter) : simple et sûr.
- Résidents d'abri observés à leur abri (ils restent à moins d'un mètre).
- Photos : copie du canevas juste après le rendu, bras masqués pour cette image.
- Espèces des fiches : faune animée seulement ; les coraux et bénitiers n'ont pas encore de fiche.

### Limites connues (honnêtes)

- En VR, les bras suivent la tête, pas les manettes (phase VR) ; la photo et le carnet n'ont pas
  encore de geste VR.
- Non testé : son du scooter à l'oreille, écran réel, Quest 3, manette.
- La bascule arrière est une animation de caméra simple (pas de corps qui bascule).
- Les noms français de certains poissons varient selon les sources ; le nom latin fait foi.

## Phase 4 — mondes : Caraïbes validées par l'utilisateur le 2026-12-19 (Hawaï et Nosy Be ensuite)

### Ce qui a été fait (Caraïbes)

- **Monde** `src/worlds/caribbean.js` : du sud au nord, platier peu profond (cornes d'élan,
  herbier à Thalassia), plaine de sable blanc avec l'**épave**, plateau à 12-17 m strié de
  **sillons de sable** entre des éperons de corail, puis un **mur vertical** de 18 m à plus de
  55 m et le grand bleu. Eau très claire (visibilité 35 m), 28 °C. 28 lieux nommés.
- **Flore** : coraux cerveaux et étoilés, gorgones éventails pourpres, gorgones en rameaux,
  éponges-barils géantes, éponges-tubes, rares anémones géantes. Pas de bénitiers, coraux cuirs ni
  anémones à poissons-clowns (absents des Caraïbes).
- **Faune** (vérifiée pour la région ; le tableau de la spec était juste) : raie léopard, requin
  nourrice (posé au fond le jour, sur l'épave et sous le surplomb), grand barracuda curieux,
  tortue imbriquée ; poissons-anges royal et français, rascasse volante (invasive, signalée
  comme telle), girelle à tête bleue, sergent-major, chromis bleu, chirurgiens bleus, vivaneaux
  queue jaune (qui accompagnent le plongeur), carangues grands yeux, perroquets feu.
  14 fiches ; statut UICN seulement pour la tortue imbriquée (en danger critique).
- **Moteur, sans rien de propre à un monde** :
  - sillons de sable (`terrain.grooves`), couleurs du relief (`terrain.colors`), palettes de flore
    données par le monde, échelle par type, repères de la carte (`mapLabels`) ;
  - nouvelle forme **épave** (coque, château, cheminée, mât cassé, éponges et gorgones dessus,
    collision) ; nouveau type de flore **éponge-tube** ;
  - animaux : archétypes réglables par le monde (`kind` + `tune`), nouveaux archétypes **raie**
    (plane au-dessus du sable) et **fond** (repos posé au fond), modèle de **raie** avec battement
    d'ailes dans le shader ; les animaux passent par-dessus les épaves.
- **Choix du monde** : l'écran « Où plonger ? » recharge la page sur le monde choisi et rouvre
  l'équipement ; le dernier monde choisi est rechargé au lancement suivant.

### Critères

- « Chaque monde se reconnaît sur une seule capture » : à juger par l'utilisateur sur
  `docs/captures-caraibes.jpg` (épave sur sable blanc, mur, sillons, gorgones).
- « Aucune modification du moteur propre à un monde » : tenu. Les ajouts sont des options de
  configuration ; la Grande Barrière n'utilise que les valeurs par défaut (ses vitesses de nage
  sont maintenant écrites dans sa config). `tests/worlds.test.js` vérifie le contrat des deux mondes.
- Tests unitaires : 49/49. Boucle complète (`tools/loop.mjs all`) : réussie sur les deux backends,
  y compris le passage aux Caraïbes par les écrans et la mise à l'eau depuis le bateau.
- Parcours de 10 min à 3 m/s dans les Caraïbes (WebGPU, `explore.mjs … caribbean`) : 1,76 km,
  12 lieux, aucun blocage, aucune erreur ; géométries 155-184 et tas JS 53-84 Mo, sans dérive ;
  saccades (> 50 ms) les 4 premières minutes (chargement des zones, machine partagée), aucune ensuite.
- Captures : 13 vues des Caraïbes sur les deux backends, aucune erreur de console ; captures de
  la Grande Barrière refaites, sans erreur.

### Mesures (indicatives)

Pendant ces mesures, un Chrome ouvert à l'écran (pas lancé par moi) utilisait la carte graphique :
les chiffres absolus ne valent rien (la vue de départ de la Grande Barrière a mesuré 36-43 ms contre
19-27 ms plus tôt). Mesuré côte à côte dans le même passage, qualité basse, 1080p : la vue la plus
chargée des Caraïbes (forêt de gorgones, 136 appels de dessin) coûte environ 10 % de plus que le
départ de la Grande Barrière (78 appels), après allègement de cette forêt.

### Limites connues (honnêtes)

- Le modèle de tortue est celui de la tortue verte (couleurs comprises) : la tortue imbriquée n'a
  pas encore son bec ni sa carapace ambrée.
- Les points blancs de la raie ne se voient que de près.
- Non testé : à l'écran, Quest 3.

## Phase 4 — mondes : Hawaï validé par l'utilisateur le 2026-12-19 (Nosy Be ensuite)

### Ce qui a été fait (Hawaï, côte de Kona)

- **Monde** `src/worlds/hawaii.js` : du sud au nord, baie de sable peu profonde, platier de lave,
  **doigts de lave** séparés par des chenaux de sable (10-12 m) avec un **tunnel de lave** de 60 m
  et deux arches, le site des mantas, puis une pente de lave de 20 à 40 m sur du sable, et le grand
  bleu. Lave noire, peu de corail branchu (coraux en lobes, choux-fleurs). Eau bleu profond
  (visibilité 30 m), 25 °C. 17 lieux nommés.
- **Plongée de nuit aux mantas** (choisir « Nuit » à l'équipement) : six projecteurs posés au fond
  du site des mantas, faisceaux, colonne de plancton attiré par la lumière ; les mantas rejoignent
  les lumières et font des boucles verticales (sur le dos en haut de la boucle), le ventre blanc
  éclairé par-dessous. Le jour, elles nagent sur le site.
- **Faune** (vérifiée pour la région ; le tableau de la spec était juste) : chirurgien jaune,
  tortue verte (honu), dauphin à long bec (groupe de six au repos dans la baie), phoque moine
  d'Hawaï (repos au fond, remonte respirer), raie manta de récif ; en plus : requin à pointes
  blanches (posé sous le surplomb et devant le tunnel), girelle à selle et poisson-papillon grain
  de mil (endémiques), baliste écharpe (humuhumunukunukuāpuaʻa), idole des Maures, poisson-faucon,
  chirurgien bagnard, poissons-soldats à l'entrée du tunnel. 13 fiches, statuts UICN vérifiés.
- **Chant de baleines à bosse**, lointain, synthétisé (phrases de gémissements glissés), sous l'eau.
- **Moteur, sans rien de propre à un monde** :
  - forme **tunnel** (`lavaTube.js`) : coque bosselée, intérieur sombre, collision en anneaux ;
    le relief sous un tunnel est aplani et assombri (`terrain.tubes`) ;
  - **eau à l'ombre** : la diffusion de l'eau s'éteint autour d'un plongeur sous une voûte et devant
    les parois intérieures (sinon l'intérieur du tunnel était aussi clair que dehors) ;
  - **projecteurs de nuit** (`lightSpots.js`, config `lightSpots`) : une lumière ponctuelle
    toujours présente (éteinte le jour, pas de recompilation), faisceaux, plancton ;
  - animaux : modèles **dauphin** (battement vertical de la caudale) et **phoque**, forme de raie
    **manta** (lobes céphaliques, épaules claires, queue courte), archétype **pod** et groupe qui
    suit un meneur, réglage **feeder** (boucles sous les lumières la nuit) ;
  - **clairières** (jardin `clear`), couleur des formes (`color`), son `whale`.
- **Correction pour tous les mondes** : la neige marine (particules en suspension) était invisible
  depuis la phase 1 — ses quadrilatères étaient tournés à l'envers et éliminés comme faces arrière.
  Elle apparaît maintenant partout.

### Critères

- « Chaque monde se reconnaît sur une seule capture » : à juger par l'utilisateur sur
  `docs/captures-hawaii.jpg` (lave noire, tunnel, mantas de nuit).
- « Aucune modification du moteur propre à un monde » : tenu (options de configuration ;
  `tests/worlds.test.js` vérifie le contrat des trois mondes).
- Tests unitaires : 54/54 (dont boucles des mantas, groupe de dauphins, tunnel praticable).
- Captures : toutes les vues des trois mondes sur les deux backends, aucune erreur de console.
- Boucle complète (`tools/loop.mjs all`) : réussie sur les deux backends.
- Parcours de 10 min à 3 m/s dans Hawaï (WebGPU) : 1,78 km, 11 lieux, aucun blocage, aucune
  erreur ; géométries 115-141, tas JS 56-96 Mo, sans dérive. Saccades (> 50 ms) : 48 la première
  minute (chargement), puis 2 à 11 par minute, dont deux de 300 ms (cause non identifiée).

### Mesures (indicatives)

Machine partagée pendant les mesures (un Chrome ouvert à l'écran, charge ≈ 8-9) : les chiffres
absolus sont pessimistes. Dans le même passage, WebGL, qualité moyenne, 1080p, médiane :
départ Grande Barrière 57 ms, forêt de gorgones des Caraïbes 53 ms, Hawaï départ 44 ms, coraux en
lobes 50 ms, nuit aux mantas 42 ms. Hawaï n'est pas plus lourd que les autres mondes, malgré la
lumière ponctuelle du site des mantas (toujours présente). Seule la fin du tableau (WebGL) a été
conservée.

### Limites connues (honnêtes)

- Pas d'ombres portées : seul le tunnel est assombri (couleurs, eau) ; sous les arches et le
  surplomb, rien ne change.
- Les mantas paraissent bleu-cyan sous les projecteurs (le rouge est absorbé sur 3-4 m).
- Les dauphins ne sautent pas hors de l'eau.
- Le chant de baleine est une synthèse, pas un enregistrement.
- Non testé : à l'écran, Quest 3.

## Phase 4 — mondes : Nosy Be validé par l'utilisateur le 2026-12-19 (phase 4 terminée)

### Ce qui a été fait (Nosy Be, Madagascar)

- **Monde** `src/worlds/nosy-be.js` : du sud au nord, lagon peu profond (3-4 m) couvert
  d'**herbiers** (trois prairies), platier et crête du récif frangeant (2-3 m), pente de corail de
  5 à 20 m (coraux mous, tables, anémones, patates), puis de grands fonds de sable vers 25-35 m.
  Eau **verte à turquoise**, chargée de plancton (visibilité 17 m, deux fois plus de particules
  en suspension), 27 °C. Îlots boisés à l'horizon depuis la surface. 18 lieux nommés.
- **Requin-baleine en pleine eau** : un individu de 7 m qui croise entre 2 et 11 m au-dessus des
  grands fonds (« Le passage des requins-baleines »), lentement, peu farouche ; dos gris-bleu semé
  de taches claires.
- **Herbier à tortues** : six tortues vertes broutent et se reposent dans les herbiers ; deux
  tortues imbriquées (carapace ambrée) sur le récif.
- **Faune** (vérifiée pour la région) : poisson-clown mouffette (Amphiprion akallopisos, celui de
  l'océan Indien occidental), demoiselle à trois bandes, barbiers rouges, poisson-scorpion de
  l'océan Indien, poisson-papillon cocher, carangues bleues, vivaneaux à raies bleues, raie
  pastenague à points bleus. 11 fiches, statuts UICN vérifiés.
- **Moteur, options génériques** : taches sur les poissons (`colors.spots`), couleurs de la tortue
  (`colors` : la tortue imbriquée des Caraïbes a maintenant aussi sa carapace ambrée), plancton
  (`water.plankton`), îlots (`islets`).
- **Outil** : `tools/explore.mjs` nage à mi-hauteur quand le fond est à moins de 4 m (avant, il
  visait 2 m et restait bloqué sous les hauts-fonds de 1 à 2 m).

### Critères

- « Chaque monde se reconnaît sur une seule capture » : à juger par l'utilisateur sur
  `docs/captures-nosy-be.jpg` (eau verte, herbiers, requin-baleine). Les quatre mondes ont
  maintenant chacun leur teinte d'eau et leur signature.
- « Aucune modification du moteur propre à un monde » : tenu (`tests/worlds.test.js` vérifie le
  contrat des quatre mondes).
- Tests unitaires : 58/58 (dont requin-baleine en pleine eau, profondeurs de l'herbier et du large).
- Captures : toutes les vues des quatre mondes sur les deux backends, aucune erreur de console
  (avant l'allègement de l'herbier, puis les vues modifiées en WebGPU et l'herbier en WebGL).
- Boucle complète (`tools/loop.mjs all`) : réussie.
- Parcours de 10 min à 3 m/s dans Nosy Be (WebGPU, après correction) : 1,79 km, 12 lieux, aucun
  blocage, aucune erreur ; 2 images > 50 ms en 10 min ; géométries 108-130, tas JS 48-66 Mo.

### Mesures (indicatives)

Machine moins chargée que pour Hawaï (charge ≈ 4-5). Médiane, qualité moyenne, 1080p :
départ de Nosy Be 22 ms (WebGPU) / 26 ms (WebGL), comparable aux autres mondes dans le même passage.
L'herbier était la vue la plus lourde du jeu (852 k triangles, 41 ms WebGPU / 46 ms WebGL) :
herbes allégées ensuite (410 k triangles). Après allègement, seule la capture a été refaite
(17,6 ms affichés, une image) : **le banc n'a pas été relancé**.

### Limites connues (honnêtes)

- Le requin-baleine utilise le modèle de poisson générique agrandi : pas de tête large et plate, pas
  de bouche ; il ne filtre pas en surface.
- Les raies à points bleus sont petites et peu visibles dans l'eau verte.
- Le champ d'anémones est peu lisible sur la capture.
- Pas de plongée de nuit particulière à Nosy Be.
- Non testé : à l'écran, Quest 3.

## Phase 5 — finition : validée par l'utilisateur le 2026-12-19

### Ce qui a été fait

- **Réglages** (accueil et pause) : qualité (Auto ou forcée, au prochain chargement), champ de
  vision, taille du texte, sensibilité et inversion du regard (souris et manette), volumes
  (général, ambiance, respiration : deux nouveaux bus audio), mouvements réduits, rotation en VR
  (paliers ou continue, en fonction du temps), touches du clavier réaffectables (une touche ne sert
  jamais à deux actions ; libellés selon la disposition réelle du clavier, Z et non W en AZERTY).
  Gardés dans le navigateur ; une valeur invalide reprend sa valeur par défaut.
- **Accessibilité** : navigation complète au clavier (focus déplacé sur chaque écran, anneau de
  focus visible), rôles et annonces pour les lecteurs d'écran (onglets du carnet, choix
  d'équipement, messages, barre de chargement, vue 3D), taille du texte jusqu'à 130 %,
  **mouvements réduits** activés d'office si le système le demande : houle atténuée, mise à l'eau
  sans bascule, interface sans animation, flash de photo adouci.
- **Écran de chargement** : page statique avant le chargement des modules, puis barre de
  progression (rendu, carte, zones du récif construites, mesure, shaders) sur l'accueil et
  l'équipement ; on peut parcourir les écrans pendant le chargement. Message sans JavaScript.
- **Optimisation** : le jeu est limité par le coût des pixels (à demi-résolution, toutes les vues
  tiennent 60 img/s). L'échelle de rendu dynamique avait une zone morte (17,6-20 ms) qui la laissait
  à 50-56 img/s ; elle vise maintenant vraiment 60 img/s, sans osciller (essais espacés après un
  échec). Régulateur testé (`tests/quality.test.js`).
- **Mise en ligne** : `tools/dist.mjs` copie les seuls fichiers servis dans `dist/` (5,2 Mo) et
  vérifie les 129 imports relatifs ; workflow GitHub Pages (`.github/workflows/pages.yml` : tests,
  dist, publication). Le jeu démarre sans erreur ni requête manquante depuis `dist/`, y compris
  servi dans un sous-chemin comme sur GitHub Pages (`/grand-bleu/`).
- **En ligne** (avec l'accord de l'utilisateur) : dépôt public <https://github.com/Ianel/grand-bleu>,
  jeu publié sur <https://ianel.github.io/grand-bleu/> par le workflow (tests, dist, Pages). Chargé
  depuis cette adresse dans le navigateur sans écran : prêt, aucune erreur, aucune requête en échec.
  Le cahier des charges initial (`prompt-jeu-plongee.md`) n'est plus suivi (il reste dans les
  anciens commits).
- **README** : réglages, mise en ligne. Outils : `tools/settings.mjs` (chaque réglage dans le vrai
  jeu), `tools/fps.mjs` (img/s et échelle atteinte en jeu réel).

### Critère : objectifs PC atteints ou écart expliqué

Mesuré en jeu réel (pas figé), 1080p, navigateur sans écran sur l'Intel HD 620, machine calme
(Chrome de l'utilisateur fermé), une vue chargée par monde (`tools/fps.mjs`) :

| | WebGPU moyenne | WebGL moyenne | WebGPU basse |
|---|---|---|---|
| Grande Barrière, départ | 60 img/s, échelle 0,65 | 60, 0,60-0,65 | 60, 0,70-0,75 |
| Caraïbes, gorgones | 60, 0,65 | 58, 0,60 | 60, 0,70-0,75 |
| Hawaï, coraux en lobes | 60, 0,65 | 56, 0,65 | 60, 0,70-0,75 |
| Nosy Be, herbier | 56, 0,60-0,65 | 60, 0,55-0,60 | 60, 0,65-0,70 |

- **60 img/s en 1080p avec échelle dynamique : atteint** sur la plupart des vues (56-58 sur
  quelques-unes pendant la fenêtre de 10 s, le régulateur étant encore en train d'ajuster).
- **Écart expliqué** : pour y arriver, l'échelle descend à 0,55-0,75, soit une image calculée à
  environ 1050×590 à 1400×790 puis agrandie : visiblement plus douce qu'en pleine résolution. À
  échelle 1, il faut 22 à 30 ms par image (33-45 img/s). La cause est le coût par pixel (eau,
  caustiques, éclairage calculés dans chaque matériau) sur un GPU de 24 unités ; la réduire
  demanderait de simplifier ces calculs, au risque de toucher à la couleur de l'eau.
- Minimum acceptable (30 img/s en Basse) : largement tenu. Draw calls 66-104 (budget 200).
  Triangles : 300-420 k en qualité moyenne (budget 400 k), jusqu'à 600-750 k au départ de la
  Grande Barrière en qualité moyenne et haute (mesures du banc de la phase 4) : au-dessus du
  budget, sans être la limite (le coût est dans les pixels).
- Mesures sans écran : la composition et la synchronisation diffèrent d'un vrai écran. À
  confirmer à l'écran avec `?debug=1`.

### Vérifications

- Tests unitaires : 67/67 (dont réglages et régulateur d'échelle).
- `tools/settings.mjs` (WebGPU et WebGL) : chaque réglage appliqué, touche réaffectée effective en
  plongée, persistance, retour à l'écran d'origine, aucune erreur.
- `tools/controls.mjs` : toutes les commandes répondent.
- Boucle complète (`tools/loop.mjs all`) : réussie sur les deux backends (le script cherche
  maintenant les onglets du carnet par leur rôle d'onglet).
- Captures de toutes les vues (WebGPU) : aucune erreur de console.

### Limites connues (honnêtes)

- Le texte d'aide « Commandes » de l'accueil montre les touches par défaut (la liste à jour est
  dans Réglages).
- Pas de traduction (interface en français seulement, conforme à la spécification).
- Non testé : lecteur d'écran réel, écran réel, Quest 3.

## Phase 6 — VR complète (terminée, en attente de validation sur casque)

Spécification : contrôleurs, mains, ordinateur lisible au poignet, menus dans l'espace, nage par
gestes des bras, options de confort. Critère : 72 images/s stables sur Quest 3, 20 min sans inconfort.

### Fait

- **Mains** : les gants (et l'avant-bras) suivent les poignées des manettes ; lampe dans la main
  droite (sa lumière et son absorption partent de la main) ; mains suivies : la poignée du Quest
  sert de pose, poing fermé = « tenir ». Pas de modèles de manettes téléchargés (aucun CDN).
- **Nage par gestes** (`src/xr/swimGestures.js`, testé) : poignée tenue, la vitesse de la main
  (repère du joueur, sans son déplacement) pousse en sens inverse ; plafond 2,6 m/s² ; sauts de
  suivi ignorés ; l'effort fait respirer plus fort. Réglage « Nage : sticks seulement ».
- **Ordinateur au poignet** : au poignet gauche ; tourné vers les yeux à moins de 45 cm, il
  grossit ×1,6 (lisible sans gros plan).
- **Menus dans l'espace** (`src/xr/vrMenu.js`) : l'écran HTML affiché (pause, bilan, accueil,
  équipement…) est redessiné sur un panneau à 1,3 m ; rayon de visée sur chaque manette, gâchette =
  clic du vrai bouton. Y ouvre / ferme la pause. Réglages VR sur la pause. Carnet et écran
  Réglages complet : pas en VR.
- **Confort** : rotation par paliers par défaut, **autour de la tête** (pas du centre de l'espace
  de jeu) ; vignettage réglable pendant déplacements et rotation continue (anneau à 1 m, sans
  post-traitement) ; houle réduite ; pas de tangage du rig ; pas de bascule à la mise à l'eau ;
  cadre du masque masqué en VR (trop près des yeux en stéréo). Jeu en pause quand un panneau est ouvert.
- **Boutons** : A lampe, B photo, X scooter, Y pause.
- **Qualité VR** : résolution par œil réglable (80 % par défaut, appliquée à l'entrée en VR),
  fovéation maximale, qualité auto plafonnée à « Moyenne » sur Quest ; compteur d'images dans le
  casque (réglage, ou `?debug=1`) : img/s réelles, pire image, résolution.
- **Banc d'essai** : `tools/vr.mjs` + `tools/vrcheck.mjs` (Quest 3 émulé par IWER, Meta, MIT ;
  dépendances gl-matrix MIT et webxr-layers-polyfill Apache-2.0 ; outils seulement, jamais servis).

### Vérifié (émulateur, pas casque)

`node tools/vrcheck.mjs` : session (repli WebGL, l'émulateur n'a pas `XRGPUBinding`), gants sur les
manettes, lampe en main, brasse → avance (~1,4–2,3 m sur trois brasses), main ouverte sans effet,
paliers de 30° autour de la tête, vignettage, ordinateur qui grossit, pause par Y, réglage changé
au rayon, « Reprendre », bilan en panneau, compteur, 0 erreur de console.

### Non vérifié (à faire sur le Quest 3, par l'utilisateur)

- **72 images/s** et **20 minutes sans inconfort** : non mesurés (aucun casque ici).
- Chemin WebGPU en XR (le Quest accepte `"webgpu"` ; l'émulateur passe toujours par WebGL).
- Orientation exacte des gants sur les vraies manettes, réglage du gain de la brasse.
- Mains suivies (sans manettes).
- Fondus noirs (DOM) invisibles en VR : la fin de plongée passe directement au bilan.

## Journal

- Socle : git, CLAUDE.md, docs, Three.js r187 copié dans `vendor/three/`.
- Logique pure + 16 tests (`node --test "tests/*.test.js"`).
- Phase 1 : moteur, eau, récif procédural, banc, plongeur, son, VR minimale, outils de capture et de mesure.
- Retouches phase 1 : flore et faune enrichies, commandes fiabilisées, `tools/controls.mjs`.
- 2026-12-19 : phase 1 validée (stéréo Quest 3 et mesures à l'écran restent à confirmer par l'utilisateur).
- 2026-12-19 : phase 2 (zones, relief, lieux, animaux, son spatialisé, manifeste d'assets, carte) validée.
  Restent à confirmer par l'utilisateur : son à l'oreille, Quest 3, manette, modèles externes à télécharger.
- 2026-12-19 : phase 3 (déroulé complet, modes, combinaison, corps, ordinateur, scooter, corail,
  espèces, photo, carnet IndexedDB) terminée.
- 2026-12-19 : bateau ajouté sur la carte (position, cap, distance) ; phase 3 validée.
- 2026-12-19 : phase 4, Caraïbes terminées et validées.
- 2026-12-19 : phase 4, Hawaï terminé et validé.
- 2026-12-19 : phase 4, Nosy Be terminé et validé ; phase 4 validée.
- 2026-12-19 : phase 5 terminée et validée ; jeu en ligne sur https://ianel.github.io/grand-bleu/.
- 2026-12-19 : phase 6 (VR complète) terminée ; vérifiée en émulateur, en attente du test sur Quest 3.

## Prochaine étape

Validation de la phase 6 sur Quest 3 par l'utilisateur. C'est la dernière phase de la spécification.
