# Grand Bleu

Simulation de plongée sous-marine contemplative en 3D, dans le navigateur et en VR (Meta Quest 3).
Projet personnel, non commercial. Three.js r187 (WebGPU, repli WebGL 2), sans étape de build.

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

Options utiles : `?debug=1` (images/s, draw calls…), `?backend=webgl`, `?quality=low|medium|high`,
`?time=day|dusk|night`, `?pos=x,y,z&look=lacet,tangage`, `?freeze=1`, `?lamp=1`, `?assist=0`.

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
| Pause | Échap (le plongeur est figé, « Reprendre » pour continuer) |

R (scooter), Tab (ordinateur), L (carnet), clic gauche/droit : prévus en phase 3, un message l'indique.
Manette standard : sticks, A/B monter/descendre, gâchettes gilet, X lampe, Select carte (non testée ici, faute de manette).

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
Commandes VR (provisoires) : stick gauche = nager vers le regard ; stick droit = rotation par paliers
(gauche/droite) et monter/descendre (haut/bas) ; gâchette droite = vite ; bouton A = lampe.

## Tests et outils de développement

Parcours long (saccades, mémoire) : `node tools/explore.mjs 30 3` (minutes, m/s).

```bash
node --test "tests/*.test.js"
cd tools && npm install && cd ..     # une fois (Playwright, outils seulement)
node tools/shots.mjs                 # captures WebGPU + WebGL dans tools/out/
node tools/bench.mjs 1920 1080       # mesures par qualité et backend
node tools/controls.mjs              # presse chaque touche dans le vrai jeu et vérifie l'effet
```

## Licences

Code de Three.js : MIT (`vendor/three/LICENSE`). Assets : voir `CREDITS.md`.
