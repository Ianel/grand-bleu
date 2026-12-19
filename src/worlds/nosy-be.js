// Nosy Be (Madagascar) — configuration du monde (données pures, sans Three.js : ce fichier est
// aussi importé par les workers). Monde de 1024 m (zones de 64 m). Du sud au nord : lagon peu
// profond couvert d'herbiers (tortues vertes), platier et crête du récif frangeant, pente de
// corail (coraux mous, tables, anémones) de 5 à 20 m, puis de grands fonds de sable vers 25-35 m
// où passe le requin-baleine, en pleine eau. Îlots à l'horizon. Eau verte à turquoise, chargée
// de plancton (visibilité 17 m), 27 °C.

// Points d'intérêt, tous les 80 à 120 m environ. Bord de la pente : z ≈ 50 à 70 selon x.
const POIS = [
	// La pente du récif (d'ouest en est).
	{ id: 'pente-ouest', name: 'La pente de l\'ouest', x: - 390, z: 40, garden: { radius: 14, boost: { leather: 3, softTree: 2, default: 1 } } },
	{ id: 'coraux-mous', name: 'Le jardin de coraux mous', x: - 250, z: 30, garden: { radius: 16, boost: { leather: 6, softTree: 4, default: 0.6 } } },
	{ id: 'anemones', name: 'Le champ d\'anémones', x: - 100, z: 22, garden: { radius: 12, boost: { anemone: 14, default: 1 } } },
	{ id: 'mouillage', name: 'Le mouillage', x: 22, z: 34, garden: { radius: 16, boost: { leather: 4, softTree: 3, table: 3, default: 1.2 } } },
	{ id: 'tables', name: 'Les coraux tables', x: 120, z: 26, garden: { radius: 14, boost: { table: 8, default: 0.8 }, scale: { table: 1.3 } } },
	{ id: 'patate-carangues', name: 'La patate aux carangues', x: 240, z: 55, pinnacle: { radius: 7, rise: 3 },
		garden: { radius: 10, boost: { default: 1.6 } } },
	{ id: 'pente-est', name: 'La pente de l\'est', x: 400, z: 45, garden: { radius: 14, boost: { branching: 3, default: 1 } } },
	// Le platier et la crête.
	{ id: 'crete', name: 'La crête du récif', x: - 20, z: - 80, garden: { radius: 14, boost: { branching: 4, default: 1 } } },
	{ id: 'platier-ouest', name: 'Le platier de l\'ouest', x: - 300, z: - 120 },
	{ id: 'platier-est', name: 'Le platier de l\'est', x: 300, z: - 110 },
	{ id: 'patates-platier', name: 'Les patates du platier', x: 150, z: - 180 },
	// Le lagon et ses herbiers.
	{ id: 'herbier-tortues', name: 'L\'herbier aux tortues', x: - 70, z: - 390, garden: { radius: 30, boost: { seagrass: 4, default: 0.2 } } },
	{ id: 'herbier-ouest', name: 'L\'herbier de l\'ouest', x: - 360, z: - 410, garden: { radius: 24, boost: { seagrass: 4, default: 0.2 } } },
	{ id: 'herbier-est', name: 'L\'herbier de l\'est', x: 260, z: - 380, garden: { radius: 24, boost: { seagrass: 4, default: 0.2 } } },
	// Les grands fonds de sable.
	{ id: 'sable-raies', name: 'Le sable des raies', x: - 230, z: 120, garden: { radius: 10, clear: true, boost: { default: 0 } } },
	{ id: 'grand-large', name: 'Le passage des requins-baleines', x: 20, z: 260, garden: { radius: 30, clear: true, boost: { default: 0 } } },
	{ id: 'patate-large', name: 'La patate du large', x: 260, z: 190, pinnacle: { radius: 8, rise: 9 },
		garden: { radius: 10, boost: { default: 1.4, fan: 4 } } },
	{ id: 'large-ouest', name: 'Le large de l\'ouest', x: - 380, z: 240 }
];

// Petits lieux sans nom là où aucun lieu nommé n'est à moins de 55 m (tirage déterministe).
function minorPois( named ) {

	const out = [];
	let h = 3107;
	const rnd = () => ( ( h = Math.imul( h ^ ( h >>> 15 ), 2246822519 ) + 0x9e3779b9 | 0 ) >>> 0 ) / 4294967296;
	const kinds = [ 'branching', 'leather', 'massive', 'table', 'softTree' ];
	for ( let z = - 230; z <= 60; z += 100 ) for ( let x = - 440; x <= 440; x += 100 ) {

		const px = x + ( rnd() - 0.5 ) * 50, pz = Math.min( z + ( rnd() - 0.5 ) * 50, 60 );
		if ( named.some( ( p ) => Math.hypot( p.x - px, p.z - pz ) < 55 ) ) continue;
		const kind = kinds[ Math.floor( rnd() * kinds.length ) ];
		if ( rnd() < 0.35 ) out.push( { id: `pinacle-${x}-${z}`, x: px, z: pz, pinnacle: { radius: 3 + rnd() * 3, rise: 1 + rnd() * 2 }, garden: { radius: 8, boost: { [ kind ]: 4, default: 1 } } } );
		else out.push( { id: `jardin-${x}-${z}`, x: px, z: pz, garden: { radius: 9 + rnd() * 6, boost: { [ kind ]: 5, default: 1 } } } );

	}

	return out;

}

POIS.push( ...minorPois( POIS ) );

const pinnacleOf = ( p ) => ( { x: p.x, z: p.z, ...p.pinnacle } );
const gardenOf = ( p ) => ( { x: p.x, z: p.z, ...p.garden } );

const SPECIES = {
	'amphiprion-akallopisos': { name: 'Poisson-clown mouffette', latin: 'Amphiprion akallopisos', size: 'jusqu\'à 11 cm',
		facts: [ 'Orangé, une seule ligne blanche le long du dos, sans barre verticale.', 'Vit dans une anémone dont le mucus de sa peau le protège.' ] },
	'dascyllus-aruanus': { name: 'Demoiselle à trois bandes', latin: 'Dascyllus aruanus', size: 'jusqu\'à 10 cm',
		facts: [ 'Trois bandes noires sur fond blanc.', 'Se réfugie entre les branches du corail au moindre danger.' ] },
	'pseudanthias-squamipinnis': { name: 'Barbier rouge', latin: 'Pseudanthias squamipinnis', size: 'jusqu\'à 15 cm',
		facts: [ 'Nuées orange au-dessus de la pente, qui mangent le plancton.', 'Un mâle pour un groupe de femelles ; une femelle peut devenir mâle.' ] },
	'pterois-miles': { name: 'Poisson-scorpion de l\'océan Indien', latin: 'Pterois miles', size: 'jusqu\'à 35 cm',
		facts: [ 'Ici chez lui, contrairement à son cousin invasif des Caraïbes.', 'Épines venimeuses : ne pas toucher.' ] },
	'chaetodon-auriga': { name: 'Poisson-papillon cocher', latin: 'Chaetodon auriga', size: 'jusqu\'à 23 cm',
		facts: [ 'Un filament prolonge la nageoire dorsale.', 'Souvent en couple.' ] },
	'caranx-melampygus': { name: 'Carangue bleue', latin: 'Caranx melampygus', size: 'jusqu\'à 1,2 m environ',
		facts: [ 'Nageoires bleu électrique, flancs semés de points sombres.', 'Chasse en groupe le long du récif.' ] },
	'lutjanus-kasmira': { name: 'Vivaneau à raies bleues', latin: 'Lutjanus kasmira', size: 'jusqu\'à 40 cm',
		facts: [ 'Quatre lignes bleues sur fond jaune.', 'Le jour, bancs serrés et presque immobiles près des patates.' ] },
	'chelonia-mydas': { name: 'Tortue verte', latin: 'Chelonia mydas', size: 'carapace d\'environ 1 m', status: 'En danger (UICN)',
		facts: [ 'Adulte herbivore : broute les herbiers du lagon.', 'Se laisse approcher si l\'on reste calme et à distance.', 'Remonte respirer à la surface.' ] },
	'eretmochelys-imbricata': { name: 'Tortue imbriquée', latin: 'Eretmochelys imbricata', size: 'carapace jusqu\'à 1 m environ', status: 'En danger critique (UICN)',
		facts: [ 'Bec étroit et crochu.', 'Se nourrit surtout d\'éponges, sur le récif.', 'Écailles de la carapace qui se chevauchent.' ] },
	'taeniura-lymma': { name: 'Raie pastenague à points bleus', latin: 'Taeniura lymma', size: 'disque jusqu\'à 35 cm environ',
		facts: [ 'Points bleu vif sur un dos ocre.', 'Le jour, posée sur le sable près des coraux ou sous un surplomb.', 'Aiguillon venimeux sur la queue.' ] },
	'rhincodon-typus': { name: 'Requin-baleine', latin: 'Rhincodon typus', size: 'jusqu\'à 18 m environ', status: 'En danger (UICN)',
		facts: [ 'Le plus grand poisson du monde, inoffensif : il filtre le plancton.', 'Vient à Nosy Be surtout en fin d\'année, quand le plancton abonde.', 'Ses taches claires sont propres à chaque individu.', 'Garder ses distances et ne pas le toucher.' ] }
};

// Tortue imbriquée : carapace ambrée marbrée de brun, plastron jaune pâle.
const HAWKSBILL = { shell: [ 0.5, 0.3, 0.12 ], plastron: [ 0.78, 0.7, 0.45 ], skin: [ 0.34, 0.27, 0.18 ] };
// Raie à points bleus : dos ocre, points bleu vif, queue moyenne.
const BLUESPOTTED = { kind: 'bottom', model: 'ray', species: 'taeniura-lymma', length: 0.32, flap: 2,
	tune: { depth: [ 2, 28 ], clear: 0.12, fear: 1.5 }, shape: { tail: 0.8 },
	colors: { back: [ 0.5, 0.42, 0.22 ], belly: [ 0.9, 0.88, 0.85 ], spots: [ 0.15, 0.45, 0.95 ] } };

export default {

	id: 'nosy-be',
	name: 'Nosy Be',
	seed: 3107,

	size: 1024,
	zoneSize: 64,
	bounds: { halfSize: 480, softMargin: 12 },
	spawn: { x: 22, y: - 5, z: 40, yaw: 180, pitch: - 22 },
	mapLabels: { top: 'NOSY BE', bottom: 'LE LARGE' },

	water: {
		// Eau verte à turquoise : le plancton absorbe le bleu et diffuse le vert.
		absorption: [ 0.36, 0.08, 0.075 ],
		visibility: 17,
		scatterTint: [ 0.72, 1.0, 0.78 ],
		temperature: 27,
		waveHeight: 0.3,
		surge: { strength: 10, period: 8, decayDepth: 6 },
		plankton: 2.2
	},

	light: {
		day: { elevation: 64, azimuth: 30, sun: [ 1.0, 0.98, 0.9 ], sunIntensity: 3.3, ambient: 0.95 },
		dusk: { elevation: 12, azimuth: 290, sun: [ 1.0, 0.68, 0.4 ], sunIntensity: 1.3, ambient: 0.32 },
		night: { elevation: 40, azimuth: 60, sun: [ 0.55, 0.65, 1.0 ], sunIntensity: 0.05, ambient: 0.02 }
	},

	terrain: {
		// [distance signée au bord de la pente (m), altitude y]. Lagon, platier, pente douce, sable.
		profile: [
			[ - 700, - 1.4 ], [ - 600, - 2.4 ], [ - 480, - 3.6 ], [ - 380, - 4.4 ], [ - 310, - 3.8 ],
			[ - 250, - 3.0 ], [ - 170, - 2.7 ], [ - 100, - 2.9 ], [ - 50, - 5 ], [ - 15, - 8.5 ],
			[ 0, - 12 ], [ 15, - 17 ], [ 40, - 22 ], [ 90, - 26 ], [ 200, - 30 ], [ 400, - 36 ]
		],
		// Sable : lagon des herbiers, grands fonds.
		sandBands: [ [ - 560, - 320 ], [ 45, 400 ] ],
		wall: { z: 60, amplitude: 14, frequency: 0.006, noise: 9, spurs: 1.8, spurScale: 0.11 },
		pinnacles: POIS.filter( ( p ) => p.pinnacle ).map( pinnacleOf ),
		detail: { amplitude: 0.8, scale: 0.08, sandAmplitude: 0.25, fine: 0.35, fineScale: 0.45 },
		// Sable corallien beige, récif brun-vert.
		colors: { sand: [ 0.72, 0.68, 0.55 ], reef: [ 0.26, 0.24, 0.17 ], algae: [ 0.2, 0.24, 0.12 ], wall: [ 0.28, 0.24, 0.2 ] }
	},

	scatter: {
		gardens: POIS.filter( ( p ) => p.garden ).map( gardenOf ),
		types: [
			{ type: 'branching', depth: [ 1, 16 ], maxSlope: 0.6, density: 0.24, clump: 0.55, palette: 'acropora' },
			{ type: 'table', depth: [ 3, 16 ], maxSlope: 0.4, density: 0.05, clump: 0.5, palette: 'table' },
			{ type: 'massive', depth: [ 2, 30 ], maxSlope: 0.75, density: 0.12, wall: 0.05, clump: 0.4, palette: 'porites' },
			// Coraux mous (cuirs, arbres) : très présents sur la pente.
			{ type: 'leather', depth: [ 2, 22 ], maxSlope: 0.7, density: 0.16, wall: 0.06, clump: 0.45, palette: 'leather' },
			{ type: 'softTree', depth: [ 6, 30 ], maxSlope: 1.0, density: 0.08, wall: 0.1, clump: 0.4, palette: 'softTree' },
			{ type: 'fan', depth: [ 12, 35 ], minSlope: 0.15, maxSlope: 1.0, density: 0.03, wall: 0.06, clump: 0.4, palette: 'gorgonian' },
			// Anémones magnifiques (poissons-clowns).
			{ type: 'anemone', depth: [ 3, 18 ], maxSlope: 0.5, density: 0.01, clump: 0.3, palette: 'anemone' },
			{ type: 'rock', depth: [ 0, 40 ], maxSlope: 0.6, density: 0.03, wall: 0.04, clump: 0.2, palette: 'rock' },
			// Herbiers du lagon (et quelques touffes sur le sable du large).
			{ type: 'seagrass', depth: [ 1, 8 ], maxSlope: 0.3, density: 0.4, clump: 0.6, onSand: true, palette: 'seagrass', scale: 1.2 }
		]
	},

	residents: [
		{ species: 'amphiprion-akallopisos', from: 'anemone', maxHomes: 6, spacing: 2, perHome: 2, lift: 0.28, fixed: true,
			radius: 0.25, speed: 1.1, fear: 1.8, hide: true, length: 0.09,
			shape: { height: 0.38, width: 0.16, rings: 7, radial: 6 },
			colors: { back: [ 0.95, 0.92, 0.88 ], body: [ 0.95, 0.55, 0.3 ], belly: [ 0.95, 0.65, 0.42 ], fins: [ 0.95, 0.6, 0.35 ] } },
		{ species: 'dascyllus-aruanus', from: 'branching', maxHomes: 8, spacing: 4, perHome: 6, lift: 0.5, depth: [ 1, 15 ],
			radius: 0.7, speed: 0.6, fear: 1.6, hide: true, length: 0.07,
			shape: { height: 0.6, width: 0.12, rings: 6, radial: 6 },
			colors: { back: [ 0.92, 0.92, 0.9 ], body: [ 0.92, 0.92, 0.9 ], belly: [ 0.92, 0.92, 0.9 ],
				bars: [ [ 0.1, 0.24 ], [ 0.42, 0.56 ], [ 0.75, 0.88 ] ], barColor: [ 0.05, 0.05, 0.06 ] } },
		{ species: 'pseudanthias-squamipinnis', from: 'leather', maxHomes: 8, spacing: 6, perHome: 10, lift: 1.4, depth: [ 4, 30 ],
			radius: 2, speed: 0.7, fear: 1.5, length: 0.1,
			shape: { height: 0.32, width: 0.1, rings: 6, radial: 6, tail: 1.2 },
			colors: { back: [ 0.95, 0.5, 0.2 ], body: [ 0.98, 0.58, 0.25 ], belly: [ 0.98, 0.7, 0.45 ] } },
		{ species: 'chaetodon-auriga', from: 'massive', maxHomes: 4, spacing: 10, perHome: 2, lift: 0.9, depth: [ 1, 25 ], fixed: true,
			radius: 2.2, speed: 0.15, fear: 2, length: 0.18,
			shape: { height: 0.7, width: 0.08, rings: 8, radial: 6, dorsal: 1.5 },
			colors: { back: [ 0.95, 0.85, 0.2 ], body: [ 0.92, 0.92, 0.88 ], belly: [ 0.95, 0.95, 0.92 ], fins: [ 0.95, 0.8, 0.15 ], bars: [ [ 0.08, 0.13 ] ], barColor: [ 0.05, 0.05, 0.05 ] } },
		{ species: 'pterois-miles', from: 'rock', maxHomes: 2, spacing: 10, perHome: 1, lift: 0.5, depth: [ 3, 35 ], fixed: true,
			radius: 0.3, speed: 0.05, fear: 1, length: 0.28,
			shape: { height: 0.4, width: 0.12, rings: 8, radial: 6, dorsal: 2.2, tail: 1.1 },
			colors: { back: [ 0.55, 0.2, 0.12 ], body: [ 0.92, 0.85, 0.78 ], belly: [ 0.95, 0.9, 0.85 ], fins: [ 0.7, 0.35, 0.28 ],
				bars: [ [ 0.1, 0.15 ], [ 0.24, 0.29 ], [ 0.38, 0.43 ], [ 0.52, 0.57 ], [ 0.66, 0.71 ], [ 0.8, 0.85 ] ], barColor: [ 0.5, 0.13, 0.07 ] } }
	],

	schools: [
		// Carangues bleues : groupe de chasse autour de la patate.
		{ species: 'caranx-melampygus', count: 30, length: 0.6, anchor: [ 240, - 12, 60 ], radius: 25, depth: [ 4, 28 ],
			shape: { height: 0.36, width: 0.11, tail: 1.3 },
			colors: { back: [ 0.25, 0.4, 0.55 ], body: [ 0.62, 0.7, 0.75 ], belly: [ 0.85, 0.88, 0.88 ], fins: [ 0.2, 0.5, 0.95 ] } },
		// Vivaneaux à raies bleues : banc serré près de la patate du large.
		{ species: 'lutjanus-kasmira', count: 60, length: 0.25, anchor: [ 260, - 20, 182 ], radius: 9, aboveFloor: 1.2, depth: [ 6, 32 ],
			behavior: { perception: 1.5, separation: 0.45, wCoh: 0.8, wAli: 0.6, wHome: 0.9, wWander: 0.15, cruise: 0.12, fear: [ 1.8, 1.4, 0.5 ] },
			shape: { height: 0.32, width: 0.11, rings: 8, radial: 6 },
			colors: { back: [ 0.92, 0.78, 0.2 ], body: [ 0.95, 0.82, 0.25 ], belly: [ 0.95, 0.92, 0.7 ],
				fins: [ 0.95, 0.85, 0.2 ] } }
	],

	animals: [
		// Requin-baleine : en pleine eau, près de la surface, au-dessus des grands fonds.
		{ kind: 'ray', species: 'rhincodon-typus', poi: 'grand-large', count: 1, radius: 110, length: 7, flap: 0.9,
			tune: { cruise: 0.7, fast: 1.1, fear: 0.8, keepAway: 3, clear: 22, depth: [ 1, 7 ], turn: 0.22 },
			shape: { height: 0.24, width: 0.34, rings: 72, radial: 36, tail: 1.3, dorsal: 1.2 },
			colors: { back: [ 0.2, 0.25, 0.3 ], body: [ 0.26, 0.31, 0.36 ], belly: [ 0.85, 0.85, 0.82 ], spots: [ 0.85, 0.88, 0.88 ], spotDensity: 15 } },
		// Tortues vertes : l'herbier aux tortues (broutent et se reposent).
		{ kind: 'turtle', species: 'chelonia-mydas', poi: 'herbier-tortues', count: 4, radius: 40, length: 1.0 },
		{ kind: 'turtle', species: 'chelonia-mydas', poi: 'herbier-ouest', count: 1, radius: 40, length: 0.9 },
		{ kind: 'turtle', species: 'chelonia-mydas', poi: 'herbier-est', count: 1, radius: 40, length: 0.95 },
		// Tortues imbriquées : sur le récif.
		{ kind: 'turtle', species: 'eretmochelys-imbricata', poi: 'coraux-mous', count: 1, radius: 30, length: 0.8, colors: HAWKSBILL },
		{ kind: 'turtle', species: 'eretmochelys-imbricata', poi: 'tables', count: 1, radius: 30, length: 0.75, colors: HAWKSBILL },
		// Raies à points bleus : sur le sable au pied du récif.
		{ ...BLUESPOTTED, poi: 'anemones', count: 1, radius: 15 },
		{ ...BLUESPOTTED, poi: 'sable-raies', count: 2, radius: 20 },
		{ ...BLUESPOTTED, poi: 'crete', count: 1, radius: 20 }
	],

	species: SPECIES,
	pois: POIS.filter( ( p ) => p.name ).map( ( { id, name, x, z } ) => ( { id, name, x, z } ) ),
	features: POIS.flatMap( ( p ) => p.features || [] ),

	sounds: [
		{ type: 'boat', x: 18, y: 0, z: 30, gain: 0.6 },
		{ type: 'surf', x: 0, y: 0, z: - 120, gain: 1 },
		{ type: 'surf', x: - 300, y: 0, z: - 130, gain: 0.9 },
		{ type: 'surf', x: 300, y: 0, z: - 120, gain: 0.9 }
	],

	boat: { x: 18, z: 30, heading: 80 },
	coast: { direction: 185, distance: 760 },
	// Îlots au loin (Nosy Komba, Nosy Tanikely, Nosy Sakatia, à la manière de).
	islets: [
		{ direction: 140, distance: 1100, width: 320, height: 90 },
		{ direction: 95, distance: 1300, width: 120, height: 22 },
		{ direction: 250, distance: 1000, width: 200, height: 45 }
	]

};
