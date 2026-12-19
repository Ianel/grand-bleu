# Grand Bleu

Simulation de plongée sous-marine contemplative en 3D, dans le navigateur et en VR (Meta Quest 3).
Projet personnel, non commercial. Three.js r187 (WebGPU, repli WebGL 2), sans étape de build.

> Ce jeu n'est pas un outil de formation à la plongée.

## Lancer le jeu

Les modules ES ne se chargent pas depuis `file://` : il faut un petit serveur local.

```bash
python3 -m http.server 8080
```

ou `npx serve -l 8080`, puis ouvrir <http://localhost:8080/>.

Options utiles : `?debug=1` (images/s, draw calls…), `?backend=webgl`, `?quality=low`.

## Commandes (PC)

| Action | Touche |
|---|---|
| Nager | W A S D (Z Q S D en AZERTY : touches physiques) |
| Regarder | Souris (cliquer pour capturer le pointeur) |
| Monter / descendre | Espace / C |
| Sprint | Maj |
| Purger / gonfler le gilet | touches physiques A / E en AZERTY (Q / E en QWERTY) |
| Lampe | F |
| Pause | Échap |

## Tests

```bash
node --test "tests/*.test.js"
```

## Licences

Code de Three.js : MIT (`vendor/three/LICENSE`). Assets : voir `CREDITS.md`.
