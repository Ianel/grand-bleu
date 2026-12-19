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
		absorption: [ 0.35, 0.07, 0.03 ],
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
		day: { elevation: 62, azimuth: 135, sun: [ 1.0, 0.97, 0.9 ], sunIntensity: 3.2, ambient: 0.9 },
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
		wall: { z: 34, amplitude: 9, frequency: 0.031, noise: 6 },
		pinnacles: [
			{ x: 38, z: 6, radius: 7, top: - 5 },
			{ x: - 52, z: - 70, radius: 5, top: - 2.5 },
			{ x: 10, z: - 82, radius: 4, top: - 3.5 }
		],
		detail: { amplitude: 0.9, scale: 0.09, sandAmplitude: 0.25 }
	},

	// Placement des coraux : espèces dominantes par zone de profondeur et de pente.
	scatter: {
		cellSize: 40,
		types: [
			{ type: 'branching', depth: [ 2, 16 ], maxSlope: 0.55, density: 0.09, clump: 0.6, palette: 'acropora' },
			{ type: 'table', depth: [ 3, 14 ], maxSlope: 0.35, density: 0.018, clump: 0.5, palette: 'table' },
			{ type: 'massive', depth: [ 2, 30 ], maxSlope: 0.7, density: 0.035, clump: 0.4, palette: 'porites' },
			{ type: 'fan', depth: [ 10, 45 ], minSlope: 0.25, maxSlope: 1.0, density: 0.05, clump: 0.5, palette: 'gorgonian' },
			{ type: 'sponge', depth: [ 12, 45 ], maxSlope: 0.9, density: 0.025, clump: 0.3, palette: 'sponge' },
			{ type: 'rock', depth: [ 0, 60 ], maxSlope: 0.5, density: 0.02, clump: 0.2, palette: 'rock' }
		]
	},

	schools: [
		// Fusiliers à dos jaune (Caesio teres), courants sur la Grande Barrière.
		{ species: 'caesio-teres', count: 140, length: 0.28, anchor: [ 6, - 12, 26 ], radius: 18, depth: [ 6, 18 ],
			colors: { back: [ 0.95, 0.78, 0.05 ], body: [ 0.12, 0.35, 0.85 ], belly: [ 0.92, 0.94, 0.98 ] } }
	],

	boat: { x: - 14, z: - 22, heading: 30 },
	coast: { direction: 210, distance: 900 }

};
