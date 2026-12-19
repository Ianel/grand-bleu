// Grande Barrière de corail — configuration du monde (données pures, sans Three.js :
// ce fichier est aussi importé par le worker des bancs de poissons).
// Monde de 1024 m (zones de 64 m). Du sud au nord : crête récifale (hauts-fonds, limite
// naturelle), lagon sableux à pâtés coralliens, platier et jardins, pente externe, tombant
// (haut vers 13 m, pied au-delà de 40 m), puis le grand bleu jusqu'à 65 m.

// Points d'intérêt, placés à la main tous les 80 à 120 m environ. Chacun peut ajouter un pinacle
// au relief (rise : hauteur au-dessus du fond), un jardin plus dense (boost par type de flore ;
// allowSand : types autorisés sur le sable), des formes (arche, surplomb sur la paroi).
// Bord du tombant mesuré : z ≈ 233 à 258 selon x (voir docs/PROGRESS.md).
const POIS = [
	// Le long du tombant (d'ouest en est).
	{ id: 'grande-arche', name: 'La grande arche', x: - 340, z: 228,
		features: [ { type: 'arch', x: - 340, z: 228, span: 12, rise: 0.9, thickness: 1.8, yaw: 20 } ],
		garden: { radius: 14, boost: { softTree: 4, fan: 3, default: 1 } } },
	{ id: 'napoleon', name: 'Le territoire du napoléon', x: - 230, z: 222,
		garden: { radius: 16, boost: { massive: 3, table: 3, default: 1 } } },
	{ id: 'surplomb-requins', name: 'Le surplomb aux requins', x: - 120, z: 236,
		features: [ { type: 'overhang', x: - 120, onWall: true, depth: 22, width: 12, depthOut: 5 },
			{ type: 'overhang', x: - 108, onWall: true, depth: 31, width: 8, depthOut: 3.5 } ] },
	{ id: 'mouillage', name: 'Le mouillage', x: - 8, z: 232,
		garden: { radius: 16, boost: { default: 2.5, branching: 0.8 } } },
	{ id: 'arche', name: 'L\'arche du bord', x: 100, z: 244,
		features: [ { type: 'arch', x: 100, z: 244, span: 9, rise: 1.1, thickness: 1.4, yaw: - 15 } ],
		garden: { radius: 12, boost: { fan: 2, softTree: 2, default: 0.5 } } },
	{ id: 'corniche-barbiers', name: 'La corniche aux barbiers', x: 210, z: 250,
		features: [ { type: 'overhang', x: 210, onWall: true, depth: 17, width: 10, depthOut: 4 } ],
		garden: { radius: 12, boost: { softTree: 6, default: 1 } } },
	{ id: 'surplomb-gorgones', name: 'Le surplomb des gorgones', x: 320, z: 250,
		features: [ { type: 'overhang', x: 320, onWall: true, depth: 26, width: 14, depthOut: 5 } ],
		garden: { radius: 12, boost: { fan: 5, default: 1 } } },
	{ id: 'eperon-est', name: 'L\'éperon de l\'est', x: 420, z: 230,
		pinnacle: { radius: 7, rise: 4 }, garden: { radius: 12, boost: { default: 2 } } },
	// Au large : pinacles profonds.
	{ id: 'pinacle-large', name: 'Le pinacle du large', x: - 300, z: 330, pinnacle: { radius: 12, top: - 14 },
		garden: { radius: 14, boost: { fan: 4, softTree: 3, sponge: 2, default: 1 } } },
	{ id: 'pinacle-profond', name: 'Le pinacle profond', x: 200, z: 360, pinnacle: { radius: 10, top: - 18 },
		garden: { radius: 12, boost: { fan: 4, softTree: 3, default: 1 } } },
	// Pente externe et jardins.
	{ id: 'patate', name: 'La patate', x: 38, z: 222, pinnacle: { radius: 7, top: - 5 } },
	{ id: 'tables', name: 'Le jardin de tables', x: - 60, z: 150, garden: { radius: 18, boost: { table: 8, default: 1 } } },
	{ id: 'porites', name: 'Les porites géants', x: 150, z: 140, garden: { radius: 14, boost: { massive: 6, default: 0.5 }, scale: { massive: 2.2 } } },
	{ id: 'anemones', name: 'La cité des anémones', x: - 200, z: 120, garden: { radius: 12, boost: { anemone: 40, default: 1 } } },
	{ id: 'nettoyage', name: 'La station de nettoyage', x: 280, z: 100, pinnacle: { radius: 5, rise: 2.5 },
		garden: { radius: 10, boost: { massive: 2, sponge: 2, default: 1 } } },
	{ id: 'ouest', name: 'Les jardins de l\'ouest', x: - 400, z: 150, garden: { radius: 16, boost: { leather: 4, default: 1.5 } } },
	// Platier.
	{ id: 'patate-ouest', name: 'La patate de l\'ouest', x: - 260, z: 40, pinnacle: { radius: 9, top: - 3 } },
	{ id: 'petit-pinacle', name: 'Le petit pinacle', x: 80, z: 90, pinnacle: { radius: 6, top: - 4 } },
	{ id: 'cornes-de-cerf', name: 'Le champ de cornes de cerf', x: - 80, z: - 20, garden: { radius: 20, boost: { branching: 4, default: 0.5 } } },
	{ id: 'coraux-mous', name: 'Le jardin de coraux mous', x: 180, z: - 100, garden: { radius: 16, boost: { leather: 8, default: 1 } } },
	{ id: 'patate-est', name: 'La patate de l\'est', x: 300, z: - 40, pinnacle: { radius: 8, top: - 3.5 } },
	{ id: 'anemones-ouest', name: 'Les anémones de l\'ouest', x: - 350, z: - 80, garden: { radius: 10, boost: { anemone: 30, default: 1 } } },
	{ id: 'massifs', name: 'Les massifs', x: 420, z: 40, garden: { radius: 14, boost: { massive: 4, default: 1 } } },
	// Lagon.
	{ id: 'benitiers', name: 'Le champ de bénitiers', x: - 60, z: - 300,
		garden: { radius: 22, boost: { clam: 80, default: 0 }, allowSand: [ 'clam' ] } },
	{ id: 'herbier', name: 'L\'herbier aux tortues', x: 120, z: - 360, garden: { radius: 24, boost: { seagrass: 6, default: 0 } } },
	{ id: 'pate-lagon', name: 'Le pâté du lagon', x: - 180, z: - 330, pinnacle: { radius: 10, top: - 2.2 },
		garden: { radius: 12, boost: { default: 1.5 } } },
	{ id: 'pate-sud', name: 'Le pâté du sud', x: 240, z: - 380, pinnacle: { radius: 12, top: - 1.8 } },
	{ id: 'pate-nord', name: 'Le pâté du nord', x: 60, z: - 280, pinnacle: { radius: 7, top: - 2.8 } },
	{ id: 'pate-ouest', name: 'Le pâté de l\'ouest', x: - 350, z: - 220, pinnacle: { radius: 8, top: - 3 } },
	{ id: 'pate-est', name: 'Le pâté de l\'est', x: 150, z: - 180, pinnacle: { radius: 6, top: - 2.5 } },
	{ id: 'pate-sud-ouest', name: 'Le pâté du sud-ouest', x: - 400, z: - 400, pinnacle: { radius: 9, top: - 2.5 }, garden: { radius: 12, boost: { default: 1.5 } } },
	{ id: 'lagon-est', name: 'Les pâtés de l\'est', x: 400, z: - 250, pinnacle: { radius: 7, top: - 3 }, garden: { radius: 12, boost: { default: 1.5 } } },
	{ id: 'crete', name: 'La crête', x: 0, z: - 470 }
];

// Petits lieux sans nom, complétant la grille de 100 m là où aucun lieu nommé n'est à moins
// de 55 m : pâtés coralliens dans le lagon, pinacles ou bosquets sur le platier, jardins sur la
// pente. Tirage déterministe (même monde à chaque partie).
function minorPois( named ) {

	const out = [];
	let h = 1770;
	const rnd = () => ( ( h = Math.imul( h ^ ( h >>> 15 ), 2246822519 ) + 0x9e3779b9 | 0 ) >>> 0 ) / 4294967296;
	const kinds = [ 'branching', 'table', 'massive', 'leather', 'sponge' ];
	for ( let z = - 430; z <= 230; z += 100 ) for ( let x = - 440; x <= 440; x += 100 ) {

		const px = x + ( rnd() - 0.5 ) * 50, pz = Math.min( z + ( rnd() - 0.5 ) * 50, 215 );
		if ( named.some( ( p ) => Math.hypot( p.x - px, p.z - pz ) < 55 ) ) continue;
		const kind = kinds[ Math.floor( rnd() * kinds.length ) ];
		if ( pz < - 170 ) out.push( { id: `pate-${x}-${z}`, x: px, z: pz, pinnacle: { radius: 4 + rnd() * 4, rise: 3 + rnd() * 2.5 }, garden: { radius: 8, boost: { default: 1.5 } } } );
		else if ( pz < 120 && rnd() < 0.5 ) out.push( { id: `pinacle-${x}-${z}`, x: px, z: pz, pinnacle: { radius: 3 + rnd() * 3, rise: 1.5 + rnd() * 2 }, garden: { radius: 8, boost: { [ kind ]: 4, default: 1 } } } );
		else out.push( { id: `jardin-${x}-${z}`, x: px, z: pz, garden: { radius: 10 + rnd() * 6, boost: { [ kind ]: 5, default: 1 } } } );

	}

	return out;

}

POIS.push( ...minorPois( POIS ) );

const pinnacleOf = ( p ) => ( { x: p.x, z: p.z, ...p.pinnacle } );
const gardenOf = ( p ) => ( { x: p.x, z: p.z, ...p.garden } );

export default {

	id: 'great-barrier-reef',
	name: 'Grande Barrière de corail',
	seed: 1770,

	size: 1024,
	zoneSize: 64,
	// Zone jouable (m). Le joueur est repoussé en douceur par un courant au-delà.
	bounds: { halfSize: 480, softMargin: 12 },
	spawn: { x: - 8, y: - 5, z: 232, yaw: 180, pitch: - 10 },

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
		// Profil perpendiculaire au tombant : [distance signée au bord (m), altitude y (m)].
		// Négatif = côté terre (sud), positif = large (nord). Bord du tombant vers z = 250.
		profile: [
			[ - 790, - 1.2 ], [ - 745, - 1.6 ], [ - 705, - 4.5 ], [ - 650, - 6.5 ], [ - 530, - 7.5 ],
			[ - 440, - 6.2 ], [ - 390, - 3.6 ], [ - 300, - 4.4 ], [ - 200, - 6 ], [ - 120, - 8 ],
			[ - 40, - 10 ], [ - 8, - 11 ], [ - 2, - 13 ], [ 2, - 30 ], [ 5, - 39 ], [ 30, - 45 ],
			[ 120, - 55 ], [ 280, - 65 ]
		],
		// Bandes de sable le long du profil (le lagon).
		sandBands: [ [ - 700, - 425 ] ],
		wall: { z: 250, amplitude: 14, frequency: 0.009, noise: 10, spurs: 2.2, spurScale: 0.11 },
		// Pinacles (« bommies ») : ceux des points d'intérêt (x, z, rayon, sommet ou hauteur rise).
		pinnacles: POIS.filter( ( p ) => p.pinnacle ).map( pinnacleOf ),
		detail: { amplitude: 0.9, scale: 0.09, sandAmplitude: 0.25, fine: 0.35, fineScale: 0.45 }
	},

	// Placement des coraux : espèces dominantes par zone de profondeur et de pente.
	scatter: {
		// Jardins : disques plus denses autour des points d'intérêt.
		gardens: POIS.filter( ( p ) => p.garden ).map( gardenOf ),
		types: [
			{ type: 'branching', depth: [ 2, 18 ], maxSlope: 0.6, density: 0.32, clump: 0.55, palette: 'acropora' },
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

	// Poissons sédentaires (src/fauna/residents.js), animés sur la carte graphique autour d'un abri :
	// colonie de flore du type « from » (au plus maxHomes abris par zone, espacés de spacing m).
	// radius : rayon de nage (m) ; speed : vitesse angulaire (rad/s) ; fear : distance de réaction ;
	// hide : rentre dans son abri au lieu de s'écarter ; fixed : effectif indépendant de la qualité.
	residents: [
		// Demoiselles bleu-vert (Chromis viridis) : nuages au-dessus des coraux branchus.
		{ species: 'chromis-viridis', from: 'branching', maxHomes: 8, spacing: 4, perHome: 10, lift: 0.75, depth: [ 1, 20 ],
			radius: 0.8, speed: 0.7, fear: 1.6, length: 0.075,
			shape: { height: 0.36, width: 0.13, rings: 6, radial: 6 },
			colors: { back: [ 0.35, 0.8, 0.78 ], body: [ 0.4, 0.85, 0.8 ], belly: [ 0.75, 0.95, 0.92 ] } },
		// Barbiers (Pseudanthias squamipinnis) : essaims orange autour des coraux mous de la paroi.
		{ species: 'pseudanthias-squamipinnis', from: 'softTree', maxHomes: 6, spacing: 4, perHome: 12, lift: 0.6, depth: [ 6, 30 ],
			radius: 1.4, speed: 0.45, fear: 1.6, length: 0.1,
			shape: { height: 0.3, width: 0.11, rings: 6, radial: 6, tail: 1.3 },
			colors: { back: [ 0.98, 0.45, 0.12 ], body: [ 0.98, 0.5, 0.25 ], belly: [ 0.98, 0.72, 0.5 ], fins: [ 0.9, 0.2, 0.45 ] } },
		// Poissons-clowns de la Barrière (Amphiprion akindynos) : rentrent dans l'anémone si l'on approche.
		{ species: 'amphiprion-akindynos', from: 'anemone', maxHomes: 6, spacing: 2, perHome: 2, lift: 0.28, fixed: true,
			radius: 0.25, speed: 1.1, fear: 1.8, hide: true, length: 0.1,
			shape: { height: 0.4, width: 0.16, rings: 7, radial: 6 },
			colors: { back: [ 0.55, 0.2, 0.05 ], body: [ 0.8, 0.3, 0.06 ], belly: [ 0.9, 0.45, 0.12 ], bars: [ [ 0.18, 0.26 ], [ 0.5, 0.58 ] ], fins: [ 0.95, 0.9, 0.85 ] } },
		// Poissons-papillons cocher (Chaetodon auriga), par paires autour des massifs.
		{ species: 'chaetodon-auriga', from: 'massive', maxHomes: 4, spacing: 10, perHome: 2, lift: 0.9, depth: [ 1, 25 ], fixed: true,
			radius: 2, speed: 0.18, fear: 2, length: 0.2,
			shape: { height: 0.62, width: 0.08, rings: 8, radial: 6, dorsal: 1.6 },
			colors: { back: [ 0.95, 0.78, 0.08 ], body: [ 0.92, 0.9, 0.84 ], belly: [ 0.9, 0.88, 0.8 ], bars: [ [ 0.1, 0.17 ] ], barColor: [ 0.06, 0.05, 0.04 ], fins: [ 0.95, 0.75, 0.05 ] } }
	],

	// Faune. Bancs pélagiques (anchor), poissons territoriaux autour d'un habitat (homesFrom :
	// colonies de flore les plus proches d'un point), solitaires errants (behavior.wWander).
	// Couleurs [r, v, b] linéaires ; shape : proportions du corps (longueur 1).
	schools: [
		// Fusiliers à dos jaune (Caesio teres) : un banc sur le tombant, un autre au départ.
		{ species: 'caesio-teres', count: 140, length: 0.28, anchor: [ 6, - 12, 242 ], radius: 18, depth: [ 6, 18 ],
			colors: { back: [ 0.95, 0.78, 0.05 ], body: [ 0.12, 0.35, 0.85 ], belly: [ 0.92, 0.94, 0.98 ] } },
		{ species: 'caesio-teres', count: 120, length: 0.26, anchor: [ - 8, - 6, 239 ], radius: 7, depth: [ 3, 10 ],
			behavior: { fear: [ 1, 1.2, 0.5 ] },
			colors: { back: [ 0.95, 0.78, 0.05 ], body: [ 0.12, 0.35, 0.85 ], belly: [ 0.92, 0.94, 0.98 ] } },
		// Banc compagnon de petits fusiliers (Pterocaesio tile) : reste dans le voisinage du plongeur
		// (escort : distance moyenne, m) entre 2 et 20 m.
		{ species: 'pterocaesio-tile', count: 160, length: 0.2, anchor: [ - 8, - 6, 238 ], radius: 6, depth: [ 2, 20 ], escort: 5,
			behavior: { wHome: 0.5, fear: [ 1.3, 1.2, 0.6 ], cruise: 0.5, maxSpeed: 2 },
			shape: { height: 0.24, width: 0.11, rings: 8, radial: 6, tail: 1.2 },
			colors: { back: [ 0.12, 0.3, 0.7 ], body: [ 0.25, 0.55, 0.9 ], belly: [ 0.92, 0.5, 0.55 ] } },
		// Perroquets à tête bosselée (Chlorurus microrhinos) : brouteurs solitaires près du fond.
		{ species: 'chlorurus-microrhinos', count: 16, length: 0.55, anchor: [ - 8, - 6, 238 ], radius: 25, aboveFloor: 1.2, depth: [ 1, 25 ],
			behavior: { perception: 2, separation: 1.2, wCoh: 0.05, wAli: 0.1, wHome: 0.3, wWander: 0.5, cruise: 0.35, fear: [ 2, 1.5, 0.5 ], floor: 0.6, drift: 0.3 },
			shape: { height: 0.32, width: 0.15, radial: 8 },
			colors: { back: [ 0.08, 0.42, 0.4 ], body: [ 0.12, 0.5, 0.5 ], belly: [ 0.35, 0.55, 0.45 ], fins: [ 0.1, 0.3, 0.55 ] } },
		// Nasons à éperons bleus (Naso unicornis) : petit groupe lâche au bord du tombant.
		{ species: 'naso-unicornis', count: 24, length: 0.45, anchor: [ - 20, - 12, 244 ], radius: 22, depth: [ 4, 22 ],
			behavior: { perception: 3, separation: 0.9, wCoh: 0.3, wAli: 0.6, wWander: 0.2, cruise: 0.4, fear: [ 2, 1.5, 0.5 ] },
			shape: { height: 0.34, width: 0.12, tail: 1.2 },
			colors: { back: [ 0.3, 0.33, 0.3 ], body: [ 0.42, 0.46, 0.42 ], belly: [ 0.55, 0.58, 0.55 ], fins: [ 0.25, 0.35, 0.55 ] } }
	],

	// Lieux nommés (annoncés en passant) ; les petits lieux sans nom ne sont pas listés.
	// Animaux remarquables (src/fauna/animalBrain.js) : autour d'un lieu (poi), dans un rayon (m).
	animals: [
		{ kind: 'turtle', species: 'chelonia-mydas', poi: 'herbier', count: 2, radius: 30, length: 1.0 },
		{ kind: 'turtle', species: 'chelonia-mydas', poi: 'nettoyage', count: 1, radius: 18, length: 0.9 },
		{ kind: 'turtle', species: 'chelonia-mydas', poi: 'benitiers', count: 1, radius: 40, length: 0.85 },
		{ kind: 'turtle', species: 'chelonia-mydas', poi: 'mouillage', count: 1, radius: 35, length: 0.95 },
		// Napoléon (Cheilinus undulatus) : vert-bleu, bosse frontale, curieux.
		{ kind: 'napoleon', species: 'cheilinus-undulatus', poi: 'napoleon', count: 1, radius: 30, length: 1.5, flap: 2.2,
			shape: { height: 0.4, width: 0.2, rings: 10, radial: 8, tail: 0.9, dorsal: 1.3 },
			colors: { back: [ 0.12, 0.3, 0.32 ], body: [ 0.2, 0.42, 0.4 ], belly: [ 0.4, 0.5, 0.42 ], fins: [ 0.15, 0.32, 0.3 ] } },
		// Requins gris de récif (Carcharhinus amblyrhynchos) : patrouillent le long du tombant.
		{ kind: 'shark', species: 'carcharhinus-amblyrhynchos', poi: 'surplomb-requins', count: 3, radius: 90, length: 1.6, flap: 2.6,
			shape: { height: 0.17, width: 0.15, tail: 1.6, dorsal: 2.2 },
			colors: { back: [ 0.36, 0.39, 0.42 ], body: [ 0.5, 0.53, 0.56 ], belly: [ 0.9, 0.9, 0.88 ] } },
		{ kind: 'shark', species: 'carcharhinus-amblyrhynchos', poi: 'pinacle-large', count: 1, radius: 60, length: 1.7, flap: 2.6,
			shape: { height: 0.17, width: 0.15, tail: 1.6, dorsal: 2.2 },
			colors: { back: [ 0.36, 0.39, 0.42 ], body: [ 0.5, 0.53, 0.56 ], belly: [ 0.9, 0.9, 0.88 ] } }
	],

	pois: POIS.filter( ( p ) => p.name ).map( ( { id, name, x, z } ) => ( { id, name, x, z } ) ),
	// Arches et surplombs (src/world/features.js).
	features: POIS.flatMap( ( p ) => p.features || [] ),

	// Sons localisés (src/audio/spatial.js), en plus du crépitement du récif.
	sounds: [
		{ type: 'boat', x: - 14, y: 0, z: 194, gain: 0.6 },
		{ type: 'surf', x: 0, y: 0, z: - 480, gain: 1.4 },
		{ type: 'surf', x: - 300, y: 0, z: - 480, gain: 1.2 },
		{ type: 'surf', x: 300, y: 0, z: - 480, gain: 1.2 },
		{ type: 'crunch', follow: 'chlorurus-microrhinos', gain: 0.8 }
	],

	// Fiches du carnet : courtes et exactes. Taille : longueur totale maximale connue (FishBase),
	// carapace pour la tortue. Statut UICN indiqué seulement pour les espèces évaluées menacées.
	species: {
		'chromis-viridis': { name: 'Chromis vert-bleu', latin: 'Chromis viridis', size: 'jusqu\'à 10 cm',
			facts: [ 'Vit en groupe au-dessus des coraux branchus et s\'y réfugie au moindre danger.', 'Mange le plancton dans la colonne d\'eau.' ] },
		'pseudanthias-squamipinnis': { name: 'Barbier rouge', latin: 'Pseudanthias squamipinnis', size: 'jusqu\'à 15 cm',
			facts: [ 'Femelles orange ; mâles plus grands, violacés, au long rayon dorsal.', 'Hermaphrodite : une femelle peut devenir mâle.' ] },
		'amphiprion-akindynos': { name: 'Poisson-clown de la Barrière', latin: 'Amphiprion akindynos', size: 'jusqu\'à 12 cm',
			facts: [ 'Vit dans une anémone dont le mucus de sa peau le protège.', 'Naît mâle ; le plus grand du groupe devient femelle.' ] },
		'chaetodon-auriga': { name: 'Poisson-papillon cocher', latin: 'Chaetodon auriga', size: 'jusqu\'à 23 cm',
			facts: [ 'Filament sur la nageoire dorsale, bande noire qui masque l\'œil.', 'Se déplace souvent en couple.' ] },
		'caesio-teres': { name: 'Fusilier à dos jaune', latin: 'Caesio teres', size: 'jusqu\'à 40 cm',
			facts: [ 'Bancs en pleine eau le long du récif.', 'Mange le plancton.' ] },
		'pterocaesio-tile': { name: 'Fusilier néon', latin: 'Pterocaesio tile', size: 'jusqu\'à 30 cm',
			facts: [ 'Bande bleu électrique sur le flanc.', 'Grands bancs mangeurs de plancton ; la nuit, il s\'abrite dans le récif.' ] },
		'chlorurus-microrhinos': { name: 'Poisson-perroquet', latin: 'Chlorurus microrhinos', size: 'jusqu\'à 70 cm',
			facts: [ 'Son bec, fait de dents soudées, racle les algues sur le corail mort.', 'Le calcaire broyé ressort en sable fin : on l\'entend croquer.' ] },
		'naso-unicornis': { name: 'Nason licorne', latin: 'Naso unicornis', size: 'jusqu\'à 70 cm',
			facts: [ 'Courte corne sur le front de l\'adulte.', 'Deux lames bleues tranchantes de chaque côté de la queue.', 'Herbivore : broute les algues brunes.' ] },
		'chelonia-mydas': { name: 'Tortue verte', latin: 'Chelonia mydas', size: 'carapace d\'environ 1 m', status: 'En danger (UICN)',
			facts: [ 'Adulte herbivore : herbiers et algues.', 'Doit son nom à la couleur verdâtre de sa graisse.', 'Remonte respirer à la surface.' ] },
		'cheilinus-undulatus': { name: 'Napoléon', latin: 'Cheilinus undulatus', size: 'jusqu\'à 2 m', status: 'En danger (UICN)',
			facts: [ 'Plus grand des labres ; bosse sur le front des grands adultes.', 'Mange aussi des proies que peu d\'autres touchent : acanthasters, poissons-coffres.', 'Une femelle peut devenir mâle.' ] },
		'carcharhinus-amblyrhynchos': { name: 'Requin gris de récif', latin: 'Carcharhinus amblyrhynchos', size: 'jusqu\'à 2,5 m', status: 'En danger (UICN)',
			facts: [ 'Bord arrière de la queue noir.', 'Patrouille le long du tombant.', 'Menacé, il arque le dos et baisse les pectorales : s\'éloigner.' ] }
	},

	boat: { x: - 14, z: 194, heading: 30 },
	coast: { direction: 210, distance: 900 }

};
