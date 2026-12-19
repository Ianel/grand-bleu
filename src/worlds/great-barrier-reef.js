// Grande Barrière de corail — configuration du monde (données pures, sans Three.js :
// ce fichier est aussi importé par le worker des bancs de poissons).
// Phase 1 : zone prototype de 200 × 200 m avec un tombant.

export default {

	id: 'great-barrier-reef',
	name: 'Grande Barrière de corail',
	seed: 1770,

	// Zone jouable (m). Le joueur est repoussé en douceur par un courant au-delà.
	bounds: { halfSize: 95, softMargin: 12 },
	spawn: { x: - 8, y: - 5, z: 16, yaw: 180, pitch: - 10 },

	water: {
		// Absorption de la lumière descendante, par mètre (rouge, vert, bleu).
		// Spéc. : 0,35 / 0,07 / 0,03 ; rouge ramené à 0,27 (moyenne de la bande 600-700 nm,
		// eau océanique claire) car 0,35 rendait tout bleu dès 3 m. À valider à l'œil.
		absorption: [ 0.27, 0.065, 0.03 ],
		// Visibilité horizontale typique (m) → turbidité.
		visibility: 22,
		// Teinte de la diffusion (multiplicateur, 1 = eau océanique claire).
		scatterTint: [ 0.78, 1.0, 0.98 ],
		temperature: 26,
		waveHeight: 0.35,
		surge: { strength: 14, period: 8.5, decayDepth: 7 }
	},

	light: {
		// Soleil : élévation (degrés) et azimut, selon l'heure.
		day: { elevation: 62, azimuth: 25, sun: [ 1.0, 0.97, 0.9 ], sunIntensity: 3.2, ambient: 0.9 },
		dusk: { elevation: 14, azimuth: 250, sun: [ 1.0, 0.72, 0.45 ], sunIntensity: 1.4, ambient: 0.35 },
		night: { elevation: 40, azimuth: 60, sun: [ 0.55, 0.65, 1.0 ], sunIntensity: 0.05, ambient: 0.02 }
	},

	terrain: {
		size: 240,        // côté du maillage (m), au-delà de la zone jouable
		resolution: 1.2,  // pas de la grille (m)
		// Profil perpendiculaire au tombant : [distance signée au bord (m), altitude y (m)]
		profile: [
			[ - 140, - 7 ], [ - 75, - 6.5 ], [ - 55, - 3.2 ], [ - 30, - 4.5 ],
			[ - 8, - 10 ], [ - 2, - 13 ], [ 2, - 30 ], [ 5, - 39 ], [ 30, - 45 ], [ 140, - 52 ]
		],
		wall: { z: 34, amplitude: 9, frequency: 0.031, noise: 6, spurs: 2.2, spurScale: 0.11 },
		pinnacles: [
			{ x: 38, z: 6, radius: 7, top: - 5 },
			{ x: - 52, z: - 70, radius: 5, top: - 2.5 },
			{ x: 10, z: - 82, radius: 4, top: - 3.5 }
		],
		detail: { amplitude: 0.9, scale: 0.09, sandAmplitude: 0.25, fine: 0.35, fineScale: 0.45 }
	},

	// Placement des coraux : espèces dominantes par zone de profondeur et de pente.
	scatter: {
		cellSize: 24,
		// Jardin de corail devant le point de départ (densité × (1 + boost) dans ce disque).
		garden: { x: - 8, z: 24, radius: 16, boost: 2.5 }, // gardenBoost par type pour l'ajuster
		types: [
			{ type: 'branching', depth: [ 2, 18 ], maxSlope: 0.6, density: 0.32, clump: 0.55, gardenBoost: 0.8, palette: 'acropora' },
			{ type: 'table', depth: [ 3, 16 ], maxSlope: 0.4, density: 0.06, clump: 0.5, palette: 'table' },
			{ type: 'massive', depth: [ 2, 32 ], maxSlope: 0.75, density: 0.12, wall: 0.08, clump: 0.4, palette: 'porites' },
			{ type: 'fan', depth: [ 10, 45 ], minSlope: 0.2, maxSlope: 1.0, density: 0.2, wall: 0.26, clump: 0.45, palette: 'gorgonian' },
			{ type: 'sponge', depth: [ 10, 45 ], maxSlope: 0.95, density: 0.08, wall: 0.11, clump: 0.35, palette: 'sponge' },
			{ type: 'rock', depth: [ 0, 60 ], maxSlope: 0.6, density: 0.05, wall: 0.1, clump: 0.2, palette: 'rock' },
			// Coraux mous, anémones, bénitiers, herbiers (sur le sable : onSand).
			{ type: 'leather', depth: [ 2, 20 ], maxSlope: 0.6, density: 0.1, clump: 0.45, palette: 'leather' },
			{ type: 'softTree', depth: [ 8, 40 ], maxSlope: 1.0, density: 0.05, wall: 0.13, clump: 0.4, palette: 'softTree' },
			{ type: 'anemone', depth: [ 2, 20 ], maxSlope: 0.5, density: 0.012, clump: 0.3, palette: 'anemone' },
			{ type: 'clam', depth: [ 2, 15 ], maxSlope: 0.5, density: 0.015, clump: 0.3, palette: 'clam' },
			{ type: 'seagrass', depth: [ 2, 16 ], maxSlope: 0.3, density: 0.35, clump: 0.5, onSand: true, palette: 'seagrass' }
		]
	},

	// Faune. Bancs pélagiques (anchor), poissons territoriaux autour d'un habitat (homesFrom :
	// colonies de flore les plus proches d'un point), solitaires errants (behavior.wWander).
	// Couleurs [r, v, b] linéaires ; shape : proportions du corps (longueur 1).
	schools: [
		// Fusiliers à dos jaune (Caesio teres) : un banc sur le tombant, un autre au départ.
		{ species: 'caesio-teres', count: 140, length: 0.28, anchor: [ 6, - 12, 26 ], radius: 18, depth: [ 6, 18 ],
			colors: { back: [ 0.95, 0.78, 0.05 ], body: [ 0.12, 0.35, 0.85 ], belly: [ 0.92, 0.94, 0.98 ] } },
		{ species: 'caesio-teres', count: 120, length: 0.26, anchor: [ - 8, - 6, 23 ], radius: 7, depth: [ 3, 10 ],
			behavior: { fear: [ 1, 1.2, 0.5 ] },
			colors: { back: [ 0.95, 0.78, 0.05 ], body: [ 0.12, 0.35, 0.85 ], belly: [ 0.92, 0.94, 0.98 ] } },
		// Banc compagnon de petits fusiliers (Pterocaesio tile) : reste dans le voisinage du plongeur
		// (escort : distance moyenne, m) entre 2 et 20 m.
		{ species: 'pterocaesio-tile', count: 160, length: 0.2, anchor: [ - 8, - 6, 22 ], radius: 6, depth: [ 2, 20 ], escort: 5,
			behavior: { wHome: 0.5, fear: [ 1.3, 1.2, 0.6 ], cruise: 0.5, maxSpeed: 2 },
			shape: { height: 0.24, width: 0.11, rings: 8, radial: 6, tail: 1.2 },
			colors: { back: [ 0.12, 0.3, 0.7 ], body: [ 0.25, 0.55, 0.9 ], belly: [ 0.92, 0.5, 0.55 ] } },
		// Demoiselles bleu-vert (Chromis viridis) : nuages au-dessus des coraux branchus.
		{ species: 'chromis-viridis', perHome: 12, length: 0.075, radius: 0.9, depth: [ 1, 20 ],
			homesFrom: { type: 'branching', near: [ - 8, 22 ], within: 40, count: 18, lift: 0.75 },
			behavior: { perception: 0.5, separation: 0.14, wCoh: 0.2, wAli: 0.4, wHome: 1.6, cruise: 0.12, maxSpeed: 1.1, fear: [ 1.2, 1.2, 0.3 ], floor: 0.25 },
			shape: { height: 0.36, width: 0.13, rings: 6, radial: 6 },
			colors: { back: [ 0.35, 0.8, 0.78 ], body: [ 0.4, 0.85, 0.8 ], belly: [ 0.75, 0.95, 0.92 ] } },
		// Barbiers (Pseudanthias squamipinnis) : essaims orange devant la paroi.
		{ species: 'pseudanthias-squamipinnis', perHome: 14, length: 0.1, radius: 1.6, depth: [ 4, 30 ],
			homesFrom: { type: 'softTree', near: [ 0, 34 ], within: 60, count: 12, lift: 0.6, depth: [ 8, 26 ] },
			behavior: { perception: 0.7, separation: 0.2, wCoh: 0.3, wAli: 0.5, wHome: 1.2, cruise: 0.15, maxSpeed: 1.2, fear: [ 1.2, 1, 0.3 ], floor: 0.3 },
			shape: { height: 0.3, width: 0.11, rings: 6, radial: 6, tail: 1.3 },
			colors: { back: [ 0.98, 0.45, 0.12 ], body: [ 0.98, 0.5, 0.25 ], belly: [ 0.98, 0.72, 0.5 ], fins: [ 0.9, 0.2, 0.45 ] } },
		// Poissons-clowns de la Barrière (Amphiprion akindynos), dans leurs anémones.
		{ species: 'amphiprion-akindynos', perHome: 2, length: 0.1, radius: 0.3, depth: [ 1, 25 ],
			homesFrom: { type: 'anemone', near: [ - 8, 22 ], within: 60, count: 14, lift: 0.3 },
			behavior: { perception: 0.4, separation: 0.12, wCoh: 0, wAli: 0, wHome: 2.5, cruise: 0.08, maxSpeed: 0.6, fear: [ 0.6, 0.4, 0 ], floor: 0.12 },
			shape: { height: 0.4, width: 0.16, rings: 7, radial: 6 },
			colors: { back: [ 0.55, 0.2, 0.05 ], body: [ 0.8, 0.3, 0.06 ], belly: [ 0.9, 0.45, 0.12 ], bars: [ [ 0.18, 0.26 ], [ 0.5, 0.58 ] ], fins: [ 0.95, 0.9, 0.85 ] } },
		// Poissons-papillons cocher (Chaetodon auriga), par paires autour des massifs.
		{ species: 'chaetodon-auriga', perHome: 2, length: 0.2, radius: 2.5, depth: [ 1, 25 ],
			homesFrom: { type: 'massive', near: [ - 8, 22 ], within: 50, count: 14, lift: 0.9 },
			behavior: { perception: 1, separation: 0.3, wCoh: 0.8, wAli: 0.8, wHome: 0.6, cruise: 0.22, fear: [ 1.5, 1.5, 0.5 ], floor: 0.4 },
			shape: { height: 0.62, width: 0.08, rings: 8, radial: 6, dorsal: 1.6 },
			colors: { back: [ 0.95, 0.78, 0.08 ], body: [ 0.92, 0.9, 0.84 ], belly: [ 0.9, 0.88, 0.8 ], bars: [ [ 0.1, 0.17 ] ], barColor: [ 0.06, 0.05, 0.04 ], fins: [ 0.95, 0.75, 0.05 ] } },
		// Perroquets à tête bosselée (Chlorurus microrhinos) : brouteurs solitaires près du fond.
		{ species: 'chlorurus-microrhinos', count: 16, length: 0.55, anchor: [ - 8, - 6, 22 ], radius: 25, aboveFloor: 1.2, depth: [ 1, 25 ],
			behavior: { perception: 2, separation: 1.2, wCoh: 0.05, wAli: 0.1, wHome: 0.3, wWander: 0.5, cruise: 0.35, fear: [ 2, 1.5, 0.5 ], floor: 0.6, drift: 0.3 },
			shape: { height: 0.32, width: 0.15, radial: 8 },
			colors: { back: [ 0.08, 0.42, 0.4 ], body: [ 0.12, 0.5, 0.5 ], belly: [ 0.35, 0.55, 0.45 ], fins: [ 0.1, 0.3, 0.55 ] } },
		// Nasons à éperons bleus (Naso unicornis) : petit groupe lâche au bord du tombant.
		{ species: 'naso-unicornis', count: 24, length: 0.45, anchor: [ - 20, - 12, 28 ], radius: 22, depth: [ 4, 22 ],
			behavior: { perception: 3, separation: 0.9, wCoh: 0.3, wAli: 0.6, wWander: 0.2, cruise: 0.4, fear: [ 2, 1.5, 0.5 ] },
			shape: { height: 0.34, width: 0.12, tail: 1.2 },
			colors: { back: [ 0.3, 0.33, 0.3 ], body: [ 0.42, 0.46, 0.42 ], belly: [ 0.55, 0.58, 0.55 ], fins: [ 0.25, 0.35, 0.55 ] } },
		// Requins gris de récif (Carcharhinus amblyrhynchos) : patrouille le long de la paroi.
		{ species: 'carcharhinus-amblyrhynchos', count: 2, length: 1.7, anchor: [ 0, - 24, 46 ], radius: 35, depth: [ 12, 38 ],
			behavior: { perception: 4, separation: 3, wCoh: 0, wAli: 0, wHome: 0.35, wWander: 0.6, wFlee: 1.5, cruise: 0.7, maxSpeed: 1.4, minSpeed: 0.45, maxAccel: 0.8, fear: [ 3.5, 0.5, 0 ], drift: 0.5 },
			shape: { height: 0.17, width: 0.15, tail: 1.6, dorsal: 2.2 },
			colors: { back: [ 0.36, 0.39, 0.42 ], body: [ 0.5, 0.53, 0.56 ], belly: [ 0.9, 0.9, 0.88 ] } }
	],

	boat: { x: - 14, z: - 22, heading: 30 },
	coast: { direction: 210, distance: 900 }

};
