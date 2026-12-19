// Hawaï (côte de Kona) — configuration du monde (données pures, sans Three.js : ce fichier est
// aussi importé par les workers). Monde de 1024 m (zones de 64 m). Du sud au nord : baie de
// sable peu profonde (dauphins, phoque), platier de lave, doigts de lave séparés par des
// chenaux de sable avec un tunnel et une arche, le site des mantas, puis une pente de lave qui
// tombe de 20 à 40 m sur du sable, et le grand bleu. Peu de corail branchu : coraux en lobes,
// choux-fleurs. Eau bleu profond (visibilité 30 m), 25 °C. La nuit, des projecteurs posés au
// fond du site des mantas attirent le plancton, et les mantas viennent y faire des boucles.

// Roche volcanique des formes (arches, surplomb, tunnel).
const LAVA = [ 0.08, 0.075, 0.075 ];

// Tunnel de lave : chemin (x, z) et rayon, partagés par le relief (fond assombri, aplani) et la forme.
const TUBE = { points: [ [ - 196, - 132 ], [ - 192, - 112 ], [ - 197, - 92 ], [ - 193, - 72 ] ], radius: 3, color: LAVA };

// Points d'intérêt, tous les 80 à 120 m environ. Bord de la pente : z ≈ 120 à 140 selon x.
const POIS = [
	// Le long de la pente de lave (d'ouest en est).
	{ id: 'pente-ouest', name: 'La pente de l\'ouest', x: - 400, z: 118, garden: { radius: 14, boost: { massive: 4, default: 1 } } },
	{ id: 'arche-lave', name: 'L\'arche de lave', x: - 260, z: 96,
		features: [ { type: 'arch', x: - 260, z: 96, span: 10, thickness: 1.6, yaw: 75, rise: 0.85, color: LAVA } ] },
	{ id: 'surplomb-requins', name: 'Le surplomb aux requins', x: - 120, z: 132,
		features: [ { type: 'overhang', x: - 120, depth: 25, width: 12, depthOut: 5, thickness: 2.2, onWall: true, color: LAVA } ] },
	{ id: 'champ-lobes', name: 'Le champ de coraux en lobes', x: 50, z: 70, garden: { radius: 18, boost: { massive: 7, default: 0.5 }, scale: { massive: 1.6 } } },
	{ id: 'pente-est', name: 'La pente de l\'est', x: 220, z: 120, garden: { radius: 14, boost: { branching: 3, massive: 2, default: 1 } } },
	{ id: 'pinacle-lave', name: 'Le pinacle de lave', x: 380, z: 100, pinnacle: { radius: 7, rise: 5 },
		garden: { radius: 10, boost: { default: 1.5 } } },
	// Les doigts de lave.
	{ id: 'doigts-lave', name: 'Les doigts de lave', x: - 380, z: - 20 },
	{ id: 'tunnel-lave', name: 'Le tunnel de lave', x: - 194, z: - 102,
		features: [ { type: 'tunnel', ...TUBE } ] },
	{ id: 'mantas', name: 'Le site des mantas', x: 40, z: - 60, garden: { radius: 9, clear: true, boost: { default: 0 } } },
	{ id: 'station-tortues', name: 'La station de nettoyage des tortues', x: 190, z: 0, pinnacle: { radius: 5, rise: 2 },
		garden: { radius: 10, boost: { massive: 4, default: 1 } } },
	{ id: 'choux-fleurs', name: 'Les coraux choux-fleurs', x: 360, z: - 120, garden: { radius: 14, boost: { branching: 6, default: 0.6 } } },
	{ id: 'chenal', name: 'Le grand chenal', x: - 60, z: - 170 },
	// Le platier et la baie.
	{ id: 'platier', name: 'Le platier de lave', x: - 30, z: - 290, garden: { radius: 12, boost: { massive: 3, default: 1 } } },
	{ id: 'baie-dauphins', name: 'La baie des dauphins', x: 280, z: - 380 },
	{ id: 'phoque', name: 'La plage du phoque', x: - 260, z: - 385 },
	{ id: 'arche-platier', name: 'La petite arche', x: - 420, z: - 250,
		features: [ { type: 'arch', x: - 420, z: - 250, span: 7, thickness: 1.2, yaw: 10, rise: 0.8, color: LAVA } ] },
	{ id: 'platier-est', name: 'Le platier de l\'est', x: 420, z: - 260 }
];

// Petits lieux sans nom là où aucun lieu nommé n'est à moins de 55 m (tirage déterministe).
function minorPois( named ) {

	const out = [];
	let h = 1959;
	const rnd = () => ( ( h = Math.imul( h ^ ( h >>> 15 ), 2246822519 ) + 0x9e3779b9 | 0 ) >>> 0 ) / 4294967296;
	const kinds = [ 'massive', 'massive', 'branching', 'rock' ];
	for ( let z = - 430; z <= 110; z += 100 ) for ( let x = - 440; x <= 440; x += 100 ) {

		const px = x + ( rnd() - 0.5 ) * 50, pz = Math.min( z + ( rnd() - 0.5 ) * 50, 100 );
		if ( named.some( ( p ) => Math.hypot( p.x - px, p.z - pz ) < 55 ) ) continue;
		const kind = kinds[ Math.floor( rnd() * kinds.length ) ];
		if ( rnd() < 0.35 ) out.push( { id: `pinacle-${x}-${z}`, x: px, z: pz, pinnacle: { radius: 3 + rnd() * 3, rise: 1.5 + rnd() * 2.5 }, garden: { radius: 8, boost: { [ kind ]: 4, default: 1 } } } );
		else out.push( { id: `jardin-${x}-${z}`, x: px, z: pz, garden: { radius: 9 + rnd() * 6, boost: { [ kind ]: 4, default: 1 } } } );

	}

	return out;

}

POIS.push( ...minorPois( POIS ) );

const pinnacleOf = ( p ) => ( { x: p.x, z: p.z, ...p.pinnacle } );
const gardenOf = ( p ) => ( { x: p.x, z: p.z, ...p.garden } );

const SPECIES = {
	'zebrasoma-flavescens': { name: 'Chirurgien jaune', latin: 'Zebrasoma flavescens', size: 'jusqu\'à 20 cm',
		facts: [ 'Entièrement jaune vif, avec une épine blanche de chaque côté de la queue.', 'Broute les algues sur la roche.', 'Nettoie aussi la carapace des tortues vertes.' ] },
	'acanthurus-triostegus': { name: 'Chirurgien bagnard', latin: 'Acanthurus triostegus', size: 'jusqu\'à 27 cm',
		facts: [ 'Rayé de barres noires verticales, comme une tenue de bagnard.', 'Broute en bancs nombreux qui débordent les poissons territoriaux.' ] },
	'thalassoma-duperrey': { name: 'Girelle à selle', latin: 'Thalassoma duperrey', size: 'jusqu\'à 28 cm',
		facts: [ 'Endémique d\'Hawaï.', 'Tête bleue, une « selle » orange derrière la tête.', 'Toujours en mouvement, curieuse des plongeurs.' ] },
	'chaetodon-miliaris': { name: 'Poisson-papillon grain de mil', latin: 'Chaetodon miliaris', size: 'jusqu\'à 13 cm',
		facts: [ 'Endémique d\'Hawaï.', 'Jaune semé de petits points sombres, bande noire sur l\'œil.', 'Mange souvent le plancton en pleine eau, en groupes.' ] },
	'rhinecanthus-rectangulus': { name: 'Baliste écharpe (humuhumunukunukuāpuaʻa)', latin: 'Rhinecanthus rectangulus', size: 'jusqu\'à 30 cm',
		facts: [ 'Poisson emblème de l\'État d\'Hawaï.', 'Un coin noir sur le flanc, vers la queue.', 'Se cache dans un trou de la roche et le bloque avec son épine dorsale.' ] },
	'zanclus-cornutus': { name: 'Idole des Maures', latin: 'Zanclus cornutus', size: 'jusqu\'à 23 cm',
		facts: [ 'Larges bandes noires, blanches et jaunes.', 'Longue nageoire dorsale en filament blanc.', 'Mange surtout des éponges.' ] },
	'paracirrhites-arcatus': { name: 'Poisson-faucon à œil cerclé', latin: 'Paracirrhites arcatus', size: 'jusqu\'à 14 cm',
		facts: [ 'Perché sur les coraux choux-fleurs, à l\'affût.', 'Arc orange, bleu et rouge derrière l\'œil.' ] },
	'myripristis-berndti': { name: 'Poisson-soldat à grandes écailles', latin: 'Myripristis berndti', size: 'jusqu\'à 30 cm',
		facts: [ 'Rouge, grands yeux : chasse la nuit.', 'Le jour, en groupes à l\'abri des grottes et des tunnels.' ] },
	'chelonia-mydas': { name: 'Tortue verte (honu)', latin: 'Chelonia mydas', size: 'carapace d\'environ 1 m', status: 'En danger (UICN)',
		facts: [ 'À Hawaï, on l\'appelle honu.', 'Vient aux stations de nettoyage, où des chirurgiens broutent les algues de sa carapace.', 'Remonte respirer à la surface.' ] },
	'stenella-longirostris': { name: 'Dauphin à long bec', latin: 'Stenella longirostris', size: 'jusqu\'à 2 m environ',
		facts: [ 'Se repose le jour dans les baies peu profondes et chasse la nuit au large.', 'Bondit hors de l\'eau en tournant plusieurs fois sur lui-même.', 'Vit en groupes ; ne pas le poursuivre pendant son repos.' ] },
	'neomonachus-schauinslandi': { name: 'Phoque moine d\'Hawaï', latin: 'Neomonachus schauinslandi', size: 'jusqu\'à 2,3 m environ', status: 'En danger (UICN)',
		facts: [ 'Endémique d\'Hawaï : environ 1 600 individus.', 'Dort parfois au fond, en apnée pendant plus de dix minutes.', 'Espèce protégée : garder ses distances.' ] },
	'mobula-alfredi': { name: 'Raie manta de récif', latin: 'Mobula alfredi', size: 'envergure jusqu\'à 5 m environ', status: 'Vulnérable (UICN)',
		facts: [ 'La nuit à Kona, les lumières attirent le plancton : les mantas font des boucles pour le filtrer.', 'Les taches du ventre, propres à chaque individu, permettent de les reconnaître.', 'Pas de dard : elle est sans danger.' ] },
	'triaenodon-obesus': { name: 'Requin corail à pointes blanches', latin: 'Triaenodon obesus', size: 'jusqu\'à 1,6 m environ', status: 'Vulnérable (UICN)',
		facts: [ 'Pointes blanches au bout de la dorsale et de la queue.', 'Se repose le jour dans les grottes et sous les surplombs, chasse la nuit.' ] }
};

// Couleurs communes de la manta (dos noir, épaules claires en V, ventre blanc).
const MANTA = {
	kind: 'ray', model: 'ray', species: 'mobula-alfredi', poi: 'mantas', radius: 70, length: 2, flap: 1.1,
	tune: { feeder: true, cruise: 0.6, fear: 1.3, keepAway: 1.5, depth: [ 3, 14 ], clear: 2 },
	shape: { tail: 0.15, horns: true, shoulder: [ 0.55, 0.56, 0.56 ] },
	colors: { back: [ 0.05, 0.05, 0.06 ], belly: [ 0.92, 0.92, 0.9 ] }
};

export default {

	id: 'hawaii',
	name: 'Hawaï',
	seed: 1959,

	size: 1024,
	zoneSize: 64,
	bounds: { halfSize: 480, softMargin: 12 },
	spawn: { x: 34, y: - 6, z: - 76, yaw: 160, pitch: - 25 },
	mapLabels: { top: 'CÔTE', bottom: 'LE LARGE' },

	water: {
		// Bleu profond du Pacifique : peu de plancton, le vert et le rouge s'éteignent vite.
		absorption: [ 0.33, 0.07, 0.024 ],
		visibility: 30,
		scatterTint: [ 0.55, 0.82, 1.0 ],
		temperature: 25,
		waveHeight: 0.45,
		surge: { strength: 14, period: 10, decayDepth: 7 }
	},

	light: {
		day: { elevation: 62, azimuth: 200, sun: [ 1.0, 0.98, 0.92 ], sunIntensity: 3.3, ambient: 0.9 },
		dusk: { elevation: 10, azimuth: 270, sun: [ 1.0, 0.66, 0.4 ], sunIntensity: 1.2, ambient: 0.3 },
		night: { elevation: 40, azimuth: 60, sun: [ 0.55, 0.65, 1.0 ], sunIntensity: 0.04, ambient: 0.015 }
	},

	terrain: {
		// [distance signée au bord de la pente (m), altitude y]. Pente de lave de 20 à 40 m, pas un mur.
		profile: [
			[ - 700, - 1.2 ], [ - 620, - 2.4 ], [ - 560, - 4 ], [ - 480, - 5.5 ], [ - 380, - 7.5 ],
			[ - 280, - 9.5 ], [ - 180, - 11.5 ], [ - 80, - 14 ], [ - 20, - 17.5 ], [ 0, - 20 ],
			[ 12, - 27 ], [ 28, - 35 ], [ 48, - 41 ], [ 90, - 45 ], [ 200, - 54 ], [ 400, - 75 ]
		],
		// Sable : baie peu profonde, sable au pied de la pente.
		sandBands: [ [ - 575, - 470 ], [ 45, 400 ] ],
		// Doigts de lave et chenaux de sable, perpendiculaires à la côte.
		grooves: { from: - 380, to: - 25, spacing: 24, width: 0.3, depth: 2.6 },
		tubes: [ TUBE ],
		wall: { z: 130, amplitude: 10, frequency: 0.007, noise: 8, spurs: 2.2, spurScale: 0.1 },
		pinnacles: POIS.filter( ( p ) => p.pinnacle ).map( pinnacleOf ),
		detail: { amplitude: 1.1, scale: 0.08, sandAmplitude: 0.2, fine: 0.45, fineScale: 0.5 },
		// Lave noire, sable de corail gris clair.
		colors: { sand: [ 0.6, 0.58, 0.53 ], reef: [ 0.075, 0.07, 0.07 ], algae: [ 0.09, 0.1, 0.07 ], wall: [ 0.07, 0.065, 0.065 ] }
	},

	scatter: {
		gardens: POIS.filter( ( p ) => p.garden ).map( gardenOf ),
		types: [
			// Coraux en lobes (Porites lobata) : le corail dominant, jaune-vert à brun.
			{ type: 'massive', depth: [ 2, 35 ], maxSlope: 0.8, density: 0.16, wall: 0.05, clump: 0.5,
				palette: [ [ 0.52, 0.52, 0.26 ], [ 0.45, 0.48, 0.3 ], [ 0.5, 0.42, 0.26 ], [ 0.4, 0.44, 0.38 ] ] },
			// Coraux choux-fleurs (Pocillopora meandrina) : petits, brun rosé.
			{ type: 'branching', depth: [ 1, 20 ], maxSlope: 0.7, density: 0.04, clump: 0.6, scale: 0.55,
				palette: [ [ 0.55, 0.4, 0.35 ], [ 0.6, 0.48, 0.38 ], [ 0.5, 0.42, 0.3 ] ] },
			// Blocs de lave.
			{ type: 'rock', depth: [ 0, 60 ], maxSlope: 0.8, density: 0.12, wall: 0.1, clump: 0.3,
				palette: [ [ 0.12, 0.11, 0.11 ], [ 0.15, 0.13, 0.12 ], [ 0.1, 0.1, 0.11 ] ] },
			// Éponges, rares, sous la pente.
			{ type: 'sponge', depth: [ 15, 50 ], maxSlope: 0.95, density: 0.006, wall: 0.03, clump: 0.3, scale: 0.6,
				palette: [ [ 0.6, 0.3, 0.15 ], [ 0.45, 0.2, 0.3 ] ] }
		]
	},

	residents: [
		{ species: 'thalassoma-duperrey', from: 'massive', maxHomes: 6, spacing: 6, perHome: 5, lift: 0.6, depth: [ 1, 30 ],
			radius: 1.8, speed: 0.8, fear: 1.4, length: 0.16,
			shape: { height: 0.24, width: 0.1, rings: 6, radial: 6 },
			colors: { back: [ 0.2, 0.55, 0.5 ], body: [ 0.25, 0.6, 0.45 ], belly: [ 0.35, 0.6, 0.55 ], bars: [ [ 0.62, 0.72 ] ], barColor: [ 0.95, 0.45, 0.12 ] } },
		{ species: 'chaetodon-miliaris', from: 'massive', maxHomes: 5, spacing: 8, perHome: 6, lift: 1.4, depth: [ 3, 35 ],
			radius: 1.6, speed: 0.5, fear: 1.6, length: 0.12,
			shape: { height: 0.7, width: 0.08, rings: 8, radial: 6, dorsal: 1.3 },
			colors: { back: [ 0.92, 0.82, 0.2 ], body: [ 0.95, 0.85, 0.3 ], belly: [ 0.95, 0.9, 0.55 ], bars: [ [ 0.8, 0.86 ] ], barColor: [ 0.08, 0.08, 0.08 ] } },
		{ species: 'rhinecanthus-rectangulus', from: 'rock', maxHomes: 4, spacing: 12, perHome: 1, lift: 0.5, depth: [ 1, 15 ], fixed: true,
			radius: 1.5, speed: 0.2, fear: 2, length: 0.22,
			shape: { height: 0.45, width: 0.14, rings: 8, radial: 6, dorsal: 1.2 },
			colors: { back: [ 0.45, 0.38, 0.25 ], body: [ 0.65, 0.58, 0.45 ], belly: [ 0.9, 0.88, 0.82 ], bars: [ [ 0.15, 0.35 ] ], barColor: [ 0.06, 0.06, 0.06 ] } },
		{ species: 'zanclus-cornutus', from: 'massive', maxHomes: 3, spacing: 14, perHome: 2, lift: 1.2, depth: [ 3, 30 ], fixed: true,
			radius: 2.5, speed: 0.15, fear: 1.8, length: 0.2,
			shape: { height: 0.9, width: 0.07, rings: 8, radial: 6, dorsal: 2.6 },
			colors: { back: [ 0.95, 0.95, 0.92 ], body: [ 0.95, 0.85, 0.25 ], belly: [ 0.95, 0.95, 0.9 ],
				bars: [ [ 0.25, 0.42 ], [ 0.62, 0.78 ] ], barColor: [ 0.05, 0.05, 0.05 ] } },
		{ species: 'paracirrhites-arcatus', from: 'branching', maxHomes: 4, spacing: 8, perHome: 1, lift: 0.45, depth: [ 1, 20 ], fixed: true,
			radius: 0.2, speed: 0.05, fear: 1.2, length: 0.12,
			shape: { height: 0.32, width: 0.12, rings: 6, radial: 6 },
			colors: { back: [ 0.55, 0.4, 0.38 ], body: [ 0.75, 0.6, 0.55 ], belly: [ 0.9, 0.85, 0.82 ], fins: [ 0.85, 0.5, 0.3 ] } }
	],

	schools: [
		// Chirurgiens jaunes : partout sur les doigts de lave.
		{ species: 'zebrasoma-flavescens', count: 60, length: 0.18, anchor: [ - 60, - 12, - 20 ], radius: 45, aboveFloor: 1, depth: [ 2, 25 ],
			behavior: { perception: 2, separation: 0.6, wCoh: 0.35, wAli: 0.4, wHome: 0.3, wWander: 0.4, cruise: 0.35, fear: [ 2, 1.5, 0.5 ], floor: 0.8, drift: 0.2 },
			shape: { height: 0.75, width: 0.08, rings: 8, radial: 6, dorsal: 1.4 },
			colors: { back: [ 0.95, 0.85, 0.1 ], body: [ 0.98, 0.88, 0.15 ], belly: [ 0.98, 0.9, 0.3 ], fins: [ 0.98, 0.85, 0.1 ] } },
		// Chirurgiens bagnards : grands bancs de brouteurs sur le platier.
		{ species: 'acanthurus-triostegus', count: 45, length: 0.2, anchor: [ 20, - 6, - 280 ], radius: 35, aboveFloor: 0.8, depth: [ 1, 12 ],
			behavior: { perception: 2.5, separation: 0.7, wCoh: 0.5, wAli: 0.5, wHome: 0.3, wWander: 0.3, cruise: 0.4, fear: [ 2, 1.5, 0.5 ], floor: 0.7 },
			shape: { height: 0.5, width: 0.1, rings: 8, radial: 6 },
			colors: { back: [ 0.6, 0.66, 0.6 ], body: [ 0.78, 0.82, 0.76 ], belly: [ 0.9, 0.9, 0.85 ],
				bars: [ [ 0.2, 0.24 ], [ 0.36, 0.4 ], [ 0.52, 0.56 ], [ 0.68, 0.72 ], [ 0.84, 0.88 ] ], barColor: [ 0.08, 0.08, 0.08 ] } },
		// Poissons-soldats : à l'abri, devant l'entrée du tunnel.
		{ species: 'myripristis-berndti', count: 25, length: 0.22, anchor: [ - 195, - 9, - 136 ], radius: 5, aboveFloor: 0.8, depth: [ 4, 20 ],
			behavior: { perception: 1.5, separation: 0.5, wCoh: 0.6, wAli: 0.3, wHome: 0.9, wWander: 0.2, cruise: 0.15, fear: [ 1.5, 1.2, 0.5 ], floor: 0.5 },
			shape: { height: 0.42, width: 0.12, rings: 8, radial: 6 },
			colors: { back: [ 0.7, 0.12, 0.1 ], body: [ 0.85, 0.2, 0.15 ], belly: [ 0.9, 0.45, 0.4 ], fins: [ 0.9, 0.7, 0.2 ] } }
	],

	animals: [
		// Mantas : site des mantas (boucles sous les projecteurs la nuit).
		{ ...MANTA, count: 3 },
		// Dauphins à long bec : groupe au repos dans la baie.
		{ kind: 'pod', model: 'dolphin', species: 'stenella-longirostris', poi: 'baie-dauphins', count: 6, radius: 90, length: 1.9, pod: true,
			tune: { depth: [ 1, 8 ] } },
		// Phoque moine : se repose sur le sable de la baie, remonte respirer.
		{ kind: 'bottom', model: 'seal', species: 'neomonachus-schauinslandi', poi: 'phoque', count: 1, radius: 30, length: 2.1,
			tune: { breath: [ 360, 600 ], depth: [ 2, 12 ], clear: 0.35, curious: 7, curiousChance: 0.25, restTime: [ 120, 300 ] } },
		// Tortues vertes : station de nettoyage, platier.
		{ kind: 'turtle', species: 'chelonia-mydas', poi: 'station-tortues', count: 3, radius: 22, length: 0.95 },
		{ kind: 'turtle', species: 'chelonia-mydas', poi: 'platier', count: 1, radius: 40, length: 0.9 },
		// Requins à pointes blanches : posés au fond sous le surplomb et près du tunnel.
		{ kind: 'bottom', species: 'triaenodon-obesus', poi: 'surplomb-requins', count: 2, radius: 25, length: 1.5, flap: 2.2,
			tune: { depth: [ 14, 30 ] },
			shape: { height: 0.15, width: 0.13, tail: 1.5, dorsal: 1.8 },
			colors: { back: [ 0.4, 0.42, 0.44 ], body: [ 0.5, 0.52, 0.54 ], belly: [ 0.88, 0.88, 0.86 ], fins: [ 0.85, 0.85, 0.85 ] } },
		{ kind: 'bottom', species: 'triaenodon-obesus', poi: 'tunnel-lave', count: 1, radius: 20, length: 1.4, flap: 2.2,
			shape: { height: 0.15, width: 0.13, tail: 1.5, dorsal: 1.8 },
			colors: { back: [ 0.4, 0.42, 0.44 ], body: [ 0.5, 0.52, 0.54 ], belly: [ 0.88, 0.88, 0.86 ], fins: [ 0.85, 0.85, 0.85 ] } }
	],

	// Plongée de nuit : projecteurs posés au fond du site des mantas.
	lightSpots: [ { poi: 'mantas', lamps: 6, power: 450, color: [ 1, 0.93, 0.82 ] } ],

	species: SPECIES,
	pois: POIS.filter( ( p ) => p.name ).map( ( { id, name, x, z } ) => ( { id, name, x, z } ) ),
	features: POIS.flatMap( ( p ) => p.features || [] ),

	sounds: [
		{ type: 'boat', x: 28, y: 0, z: - 64, gain: 0.6 },
		{ type: 'surf', x: 0, y: 0, z: - 490, gain: 1.3 },
		{ type: 'surf', x: - 300, y: 0, z: - 490, gain: 1.1 },
		{ type: 'surf', x: 300, y: 0, z: - 490, gain: 1.1 },
		// Baleines à bosse, au large (l'hiver, elles viennent chanter et se reproduire à Hawaï).
		{ type: 'whale', x: 900, y: - 30, z: 1400, gain: 0.7 },
		{ type: 'whale', x: - 1200, y: - 40, z: 1100, gain: 0.5 }
	],

	boat: { x: 28, z: - 64, heading: 110 },
	coast: { direction: 185, distance: 760 }

};
