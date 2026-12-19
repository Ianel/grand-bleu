# Assets à récupérer

Tout le jeu fonctionne sans aucun fichier externe : chaque modèle a une version procédurale.
Un modèle téléchargé **remplace** la version procédurale par une simple entrée dans
`assets/manifest.json`, sans modifier le code (`src/world/assets.js`).

Règle : licence CC0, CC-BY ou CC-BY-NC vérifiée **sur la page du fichier** (jamais ND, jamais
sans licence). Les sites qui demandent un compte (Sketchfab) ne sont pas contournés : vous
téléchargez le fichier vous-même dans `assets/_sources/` (non versionné), puis on l'optimise.

## Candidats (phase 2) — licence à confirmer sur la page au moment du téléchargement

La recherche indique ces licences ; elles n'ont pas encore été lues sur chaque page.

| Type du jeu | Modèle | Page | Licence annoncée | Fichier attendu dans `assets/_sources/` |
|---|---|---|---|---|
| `branching` | *Pocillopora damicornis* (Smithsonian) | https://sketchfab.com/3d-models/pocillopora-damicornis-f1bdf3535d684e6e8788d76a11807ef9 | CC0 | `pocillopora-damicornis.glb` |
| `branching` (fin) | *Seriatopora hystrix* (Smithsonian) | https://sketchfab.com/3d-models/seriatopora-hystrix-b6be88ce19e14e5bb038918d111430d5 | CC0 | `seriatopora-hystrix.glb` |
| `table` / plaque | *Montipora danae* (Smithsonian) | https://sketchfab.com/3d-models/montipora-danae-44a81e840cd94bbfb002d61fecb71083 | CC0 | `montipora-danae.glb` |
| `massive` | *Diploastrea heliopora* (Smithsonian) | https://sketchfab.com/3d-models/diploastrea-heliopora-83c4fa2752074bbcb87ea92770e73722 | CC0 | `diploastrea-heliopora.glb` |
| collection | Coraux du Smithsonian | https://sketchfab.com/Smithsonian/collections/coral-collection | CC0 | (au choix) |
| tortue | Tortue verte low-poly | https://skfb.ly/oKPGE | CC-BY | `green-turtle.glb` |

Sons : les sons du jeu sont synthétisés (spécification : « si aucun son libre ne convient,
synthétise-le »). Piste pour des enregistrements réels : NOAA Fisheries, *Sounds in the Ocean*
(https://www.fisheries.noaa.gov/national/science-data/sounds-ocean-fish-and-invertebrates) ;
les pages ne précisent pas de licence : à vérifier avant tout usage.

Écartés : WHOI (usage non commercial sur demande seulement), marchés payants (CGTrader,
TurboSquid, RenderHub).

## Intégrer un modèle

1. Optimiser (scans du Smithsonian : souvent plusieurs centaines de milliers de triangles ;
   viser 300 à 1 500 triangles par corail, car il y en a des milliers à l'écran) :

```bash
npx @gltf-transform/cli simplify assets/_sources/pocillopora-damicornis.glb /tmp/p.glb --ratio 0.005 --error 0.01
npx @gltf-transform/cli weld /tmp/p.glb assets/models/pocillopora.glb
```

2. Déclarer dans `assets/manifest.json` (le type remplacé, la hauteur en mètres après
   normalisation, une teinte facultative multipliée par la couleur d'instance) :

```json
{ "flora": { "branching": { "file": "models/pocillopora.glb", "height": 0.9 } } }
```

3. Ajouter la ligne dans `CREDITS.md` (auteur, lien, licence, modifications : « simplifié »).

Un fichier absent ou illisible laisse le modèle procédural (avertissement en console).
