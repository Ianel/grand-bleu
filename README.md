# Grand Bleu

Simulation de plongée sous-marine contemplative en 3D, dans le navigateur et en VR (Meta Quest 3).
Projet personnel, non commercial. Three.js r187 (WebGPU, repli WebGL 2), sans étape de build.

**Jouer en ligne : <https://ianel.github.io/grand-bleu/>** (Chrome ou Edge récent conseillé ; casque VR : même adresse).

> Ce jeu n'est pas un outil de formation à la plongée.

## Lancer le jeu

Les modules ES ne se chargent pas depuis `file://` : il faut un petit serveur local.

```bash
node tools/serve.mjs
```

puis ouvrir <http://localhost:8080/>. Ce serveur interdit au navigateur de garder d'anciens
fichiers en cache : après une mise à jour, un simple rechargement suffit. Avec
`python3 -m http.server 8080`, le navigateur peut garder l'ancienne version des modules :
recharger alors avec **Ctrl+Maj+R**.

Mondes disponibles : Grande Barrière de corail, Caraïbes, Hawaï (avec la plongée de nuit aux
mantas : choisir « Nuit » à l'équipement), Nosy Be (requin-baleine au large, herbiers à tortues).

Déroulé : accueil → choix du monde → équipement (combinaison ou non, mode Détente ou Réaliste,
heure) → mise à l'eau depuis le bateau → plongée → retour par l'échelle (clic gauche) → bilan.
Le carnet (espèces, plongées, photos) est gardé dans le navigateur (IndexedDB).

Options utiles : `?debug=1` (images/s, draw calls…), `?backend=webgl`, `?quality=low|medium|high`,
`?time=day|dusk|night`, `?pos=x,y,z&look=lacet,tangage`, `?freeze=1`, `?lamp=1`, `?assist=0`,
`?autostart=1` (plongée directe), `?mode=realistic`, `?suit=0` (sans combinaison).

## Commandes (PC)

| Action | Touche |
|---|---|
| Nager | Z Q S D en AZERTY, W A S D en QWERTY (touches physiques), ou flèches |
| Regarder | Souris (cliquer pour capturer le pointeur) ; à défaut, glisser bouton gauche enfoncé |
| Monter / descendre | Espace / C |
| Sprint | Maj |
| Purger / gonfler le gilet | touches physiques A / E en AZERTY (Q / E en QWERTY) |
| Lampe | F |
| Carte du récif (lieux, position) | M (la nage continue carte ouverte) |
| Scooter (2,5 m/s) | R |
| Ordinateur de plongée en gros plan | Tab |
| Interagir (remonter à bord à l'échelle) | Clic gauche |
| Photo | Clic droit |
| Carnet | L |
| Pause (finir la plongée) | Échap (le plongeur est figé, « Reprendre » pour continuer) |

Toutes les touches se changent dans **Réglages** (accueil ou pause) ; le tableau donne celles par défaut.

Observer une espèce : la regarder environ 1,5 s d'assez près, ou la photographier.
Manette standard : sticks, A/B monter/descendre, gâchettes gilet, X lampe, Select carte (non testée ici, faute de manette).

## Réglages

Depuis l'accueil ou la pause : qualité (Auto mesure la machine au chargement ; un choix forcé
s'applique au prochain chargement), champ de vision, taille du texte, sensibilité et inversion du
regard, volumes (général, ambiance, respiration), **mouvements réduits** (houle atténuée, mise à
l'eau sans bascule, interface sans animation ; activé d'office si le système le demande), rotation
en VR (par paliers ou continue) et touches du clavier (affichées selon la disposition du clavier).
Les réglages sont gardés dans le navigateur.

## Mettre en ligne (hébergement statique, HTTPS)

Le jeu n'a ni serveur ni étape de build : il suffit de servir les fichiers en HTTPS.

```bash
node tools/dist.mjs        # copie index.html, src/, vendor/, assets/, licences dans dist/ et vérifie les imports
```

**GitHub Pages** (prévu) : le workflow `.github/workflows/pages.yml` lance les tests, prépare `dist/`
et le publie à chaque poussée sur `main`. Une fois pour toutes : créer le dépôt sur GitHub, y
pousser `main`, puis Settings → Pages → Source : « GitHub Actions ». Le jeu est alors servi à
`https://<compte>.github.io/<dépôt>/` (chemins relatifs : aucun réglage de base à faire).
Pages gratuit exige un dépôt public (privé : offre payante).

Autre hébergeur : déposer le contenu de `dist/` sur n'importe quel hébergement statique HTTPS
(Netlify, Cloudflare Pages…). HTTPS est nécessaire pour la VR (WebXR) et pour WebGPU. Essai local
du dossier : `python3 -m http.server 8081 -d dist`.

## Tester sur le Meta Quest 3 (USB)

WebXR exige HTTPS ou `localhost`. Le plus simple : rediriger le port du casque vers le PC.

1. Sur le casque, activer le mode développeur (application Meta Horizon sur le téléphone →
   Appareils → Mode développeur).
2. Installer `adb` sur le PC (`sudo apt install adb` sous Ubuntu/Debian).
3. Brancher le Quest en USB, accepter « Autoriser le débogage USB » dans le casque.
4. Vérifier : `adb devices` doit lister le casque.
5. Lancer le serveur sur le PC : `python3 -m http.server 8080`.
6. Rediriger le port : `adb reverse tcp:8080 tcp:8080`.
7. Dans le navigateur du casque, ouvrir `http://localhost:8080/?debug=1`, puis « Entrer en VR ».
8. Débogage : sur le PC, Chrome → `chrome://inspect/#devices` → « inspect » sous le Quest.

Pour comparer les backends en VR : `?xr=webgl` force le renderer WebGL pour la session.
Le plus simple reste d'ouvrir directement <https://ianel.github.io/grand-bleu/> dans le navigateur du casque.

Commandes VR :

- **Nager avec les bras** : tenir la poignée (gâchette latérale) et tirer l'eau vers soi, comme une
  brasse ; pousser vers le bas fait monter. Main relâchée : le bras revient sans freiner.
- Stick gauche : nager vers le regard. Stick droit : rotation (par paliers de 30° par défaut, ou
  continue) et monter / descendre. Gâchette droite : nager vite.
- A : lampe (dans la main droite). B : photo. X : scooter. Y : pause.
- Ordinateur de plongée : au poignet gauche ; tourner le poignet vers soi pour le lire (il grossit).
- Menus : panneaux dans l'espace ; viser avec une manette, valider à la gâchette.
- Confort (pause en VR ou écran Réglages) : rotation, vignettage pendant les déplacements, nage
  aux sticks seulement, résolution VR, compteur d'images dans le casque.

## Tests et outils de développement

Parcours long (saccades, mémoire) : `node tools/explore.mjs 30 3` (minutes, m/s).

```bash
node --test "tests/*.test.js"
cd tools && npm install && cd ..     # une fois (Playwright, outils seulement)
node tools/shots.mjs                 # captures WebGPU + WebGL dans tools/out/
node tools/bench.mjs 1920 1080       # mesures par qualité et backend
node tools/controls.mjs              # presse chaque touche dans le vrai jeu et vérifie l'effet
node tools/loop.mjs all              # boucle complète : accueil → plongée → bilan → carnet
node tools/settings.mjs              # écran Réglages : chaque réglage, touches, persistance
node tools/fps.mjs webgpu medium     # img/s et échelle de rendu atteinte en jeu réel (1080p)
node tools/vrcheck.mjs               # VR dans un Quest 3 émulé (IWER) : mains, nage, menus, confort
node tools/dist.mjs                  # dossier dist/ à mettre en ligne
```

## Licences

Code de Three.js : MIT (`vendor/three/LICENSE`). Assets : voir `CREDITS.md`.
