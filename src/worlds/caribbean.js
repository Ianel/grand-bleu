// Caraïbes — configuration du monde (données pures, sans Three.js : ce fichier est aussi importé
// par les workers). Monde de 1024 m (zones de 64 m). Du sud au nord : côte et platier peu profond
// (cornes d'élan, herbier), plaine de sable avec l'épave, plateau à 12-17 m strié de sillons de
// sable entre des éperons de corail, puis un mur vertical de 18 m à plus de 55 m, et le grand bleu.
// Eau très claire (visibilité 35 m), 28 °C.

// Points d'intérêt, placés à la main tous les 80 à 120 m environ (même syntaxe que la Grande
// Barrière : pinacle, jardin, formes). Bord du mur : z ≈ 140 à 160 selon x.
const POIS = [
	// Le long du mur (d'ouest en est).
	{ id: 'mur-ouest', name: 'Le mur de l\'ouest', x: - 420, z: 138, garden: { radius: 14, boost: { sponge: 4, fan: 3, default: 1 } } },
	{ id: 'cheminee', name: 'La cheminée', x: - 300, z: 146,
		features: [ { type: 'overhang', x: - 300, depth: 26, width: 10, depthOut: 4, onWall: true } ] },
	{ id: 'eponges-geantes', name: 'Les éponges géantes', x: - 180, z: 136,
		garden: { radius: 16, boost: { sponge: 9, tube: 3, default: 1 }, scale: { sponge: 1.7 } } },
	{ id: 'mouillage', name: 'Le mouillage', x: - 20, z: 134 },
	{ id: 'arche-mur', name: 'L\'arche du mur', x: 100, z: 132,
		features: [ { type: 'arch', x: 100, z: 132, span: 9, thickness: 1.4, yaw: 20, rise: 0.9 } ],
		garden: { radius: 10, boost: { fan: 4, default: 1 } } },
	{ id: 'surplomb-nourrices', name: 'Le surplomb aux nourrices', x: 220, z: 150,
		features: [ { type: 'overhang', x: 220, depth: 21, width: 12, depthOut: 5, thickness: 2, onWall: true } ] },
	{ id: 'eperon', name: 'L\'éperon des carangues', x: 340, z: 140, pinnacle: { radius: 6, rise: 2.5 } },
	{ id: 'mur-est', name: 'Le mur de l\'est', x: 440, z: 140, garden: { radius: 14, boost: { tube: 5, default: 1 } } },
	// Le plateau aux sillons.
	{ id: 'sillons', name: 'Les sillons de sable', x: - 350, z: 50 },
	{ id: 'gorgones', name: 'La forêt de gorgones', x: - 230, z: 40, garden: { radius: 16, boost: { fan: 4, softTree: 3.5, default: 0.6 } } },
	{ id: 'cerveaux', name: 'Les coraux cerveaux', x: - 90, z: 60, garden: { radius: 14, boost: { massive: 6, default: 0.6 }, scale: { massive: 1.8 } } },
	{ id: 'tubes', name: 'Le jardin d\'éponges-tubes', x: 60, z: 40, garden: { radius: 14, boost: { tube: 10, default: 1 } } },
	{ id: 'pinacle-plateau', name: 'Le pinacle du plateau', x: 200, z: 60, pinnacle: { radius: 7, rise: 4 },
		garden: { radius: 10, boost: { default: 1.5 } } },
	{ id: 'nettoyage', name: 'La station de nettoyage', x: 360, z: 30, pinnacle: { radius: 5, rise: 2.5 } },
	// Entre le plateau et la plaine.
	{ id: 'rascasses', name: 'Le rocher aux rascasses', x: - 260, z: - 90, pinnacle: { radius: 6, rise: 3 },
		garden: { radius: 9, boost: { rock: 6, default: 1 } } },
	{ id: 'grand-massif', name: 'Le grand massif', x: 20, z: - 90, pinnacle: { radius: 9, rise: 3.5 },
		garden: { radius: 12, boost: { massive: 4, default: 1 } } },
	{ id: 'patates', name: 'Les patates', x: 180, z: - 90, pinnacle: { radius: 5, rise: 2.5 }, garden: { radius: 10, boost: { default: 1.5 } } },
	{ id: 'est-plateau', name: 'Le plateau de l\'est', x: 400, z: - 70, garden: { radius: 14, boost: { fan: 4, default: 1 } } },
	// La plaine de sable.
	{ id: 'epave', name: 'L\'épave', x: - 120, z: - 188,
		features: [ { type: 'wreck', x: - 120, z: - 188, length: 30, beam: 7, height: 4.5, yaw: 64, list: 14, sink: 1.6 } ],
		garden: { radius: 24, allowSand: [ 'tube', 'fan' ], boost: { sponge: 0.5, tube: 2, fan: 1.5, default: 0 } } },
	{ id: 'plaine', name: 'La plaine aux raies', x: 60, z: - 195 },
	{ id: 'tetes', name: 'Les têtes de corail', x: 250, z: - 185, pinnacle: { radius: 6, rise: 3 }, garden: { radius: 9, boost: { default: 2 } } },
	{ id: 'plaine-ouest', name: 'La plaine de l\'ouest', x: - 340, z: - 195, pinnacle: { radius: 4, rise: 2 } },
	{ id: 'plaine-est', name: 'La plaine de l\'est', x: 420, z: - 200 },
	// Le platier, près de la côte.
	{ id: 'herbier', name: 'L\'herbier aux tortues', x: - 60, z: - 390, garden: { radius: 24, boost: { seagrass: 6, default: 0 } } },
	{ id: 'cornes', name: 'Les cornes d\'élan', x: 150, z: - 430, garden: { radius: 20, boost: { branching: 6, default: 0.5 } } },
	{ id: 'platier-ouest', name: 'Le platier de l\'ouest', x: - 300, z: - 420, garden: { radius: 14, boost: { branching: 3, default: 1 } } },
	{ id: 'platier-est', name: 'Le platier de l\'est', x: 380, z: - 400, garden: { radius: 14, boost: { massive: 3, default: 1 } } },
	{ id: 'crete', name: 'La crête', x: 0, z: - 470 }
];

// Petits lieux sans nom là où aucun lieu nommé n'est à moins de 55 m (tirage déterministe).
function minorPois( named ) {

	const out = [];
	let h = 2804;
	const rnd = () => ( ( h = Math.imul( h ^ ( h >>> 15 ), 2246822519 ) + 0x9e3779b9 | 0 ) >>> 0 ) / 4294967296;
	const kinds = [ 'massive', 'sponge', 'fan', 'tube', 'softTree' ];
	for ( let z = - 430; z <= 120; z += 100 ) for ( let x = - 440; x <= 440; x += 100 ) {

		const px = x + ( rnd() - 0.5 ) * 50, pz = Math.min( z + ( rnd() - 0.5 ) * 50, 110 );
		if ( named.some( ( p ) => Math.hypot( p.x - px, p.z - pz ) < 55 ) ) continue;
		const kind = kinds[ Math.floor( rnd() * kinds.length ) ];
		if ( pz > - 160 && rnd() < 0.4 ) out.push( { id: `pinacle-${x}-${z}`, x: px, z: pz, pinnacle: { radius: 3 + rnd() * 3, rise: 1.5 + rnd() * 2 }, garden: { radius: 8, boost: { [ kind ]: 4, default: 1 } } } );
		else out.push( { id: `jardin-${x}-${z}`, x: px, z: pz, garden: { radius: 9 + rnd() * 6, boost: { [ kind ]: 5, default: 1 } } } );

	}

	return out;

}

POIS.push( ...minorPois( POIS ) );

const pinnacleOf = ( p ) => ( { x: p.x, z: p.z, ...p.pinnacle } );
const gardenOf = ( p ) => ( { x: p.x, z: p.z, ...p.garden } );

// Tortue imbriquée : carapace ambrée marbrée de brun, plastron jaune pâle.
const HAWKSBILL = { shell: [ 0.5, 0.3, 0.12 ], plastron: [ 0.78, 0.7, 0.45 ], skin: [ 0.34, 0.27, 0.18 ] };

const SPECIES = {
	'chromis-cyanea': { name: 'Chromis bleu', latin: 'Chromis cyanea', size: 'jusqu\'à 15 cm',
		facts: [ 'Nuages bleu vif au-dessus du récif.', 'Mange le plancton en pleine eau et se réfugie dans le corail au moindre danger.' ] },
	'thalassoma-bifasciatum': { name: 'Girelle à tête bleue', latin: 'Thalassoma bifasciatum', size: 'jusqu\'à 25 cm',
		facts: [ 'La plupart sont jaunes ; seuls les grands mâles ont la tête bleue.', 'Une femelle peut devenir mâle.' ] },
	'abudefduf-saxatilis': { name: 'Sergent-major', latin: 'Abudefduf saxatilis', size: 'jusqu\'à 23 cm',
		facts: [ 'Cinq bandes noires verticales sur un corps clair au dos jaune.', 'Le mâle garde les œufs pondus sur la roche.' ] },
	'holacanthus-ciliaris': { name: 'Poisson-ange royal', latin: 'Holacanthus ciliaris', size: 'jusqu\'à 45 cm',
		facts: [ 'Une « couronne » bleue cerclée de bleu sur le front.', 'Se nourrit surtout d\'éponges.' ] },
	'pomacanthus-paru': { name: 'Poisson-ange français', latin: 'Pomacanthus paru', size: 'jusqu\'à 41 cm',
		facts: [ 'Noir, chaque écaille bordée de jaune.', 'Souvent en couple.', 'Les juvéniles nettoient d\'autres poissons.' ] },
	'pterois-volitans': { name: 'Rascasse volante', latin: 'Pterois volitans', size: 'jusqu\'à 47 cm',
		facts: [ 'Originaire de l\'Indo-Pacifique, introduite dans l\'Atlantique ouest : espèce invasive.', 'Épines venimeuses : ne pas toucher.', 'Mange les petits poissons du récif, sans prédateur local efficace.' ] },
	'acanthurus-coeruleus': { name: 'Chirurgien bleu', latin: 'Acanthurus coeruleus', size: 'jusqu\'à 39 cm',
		facts: [ 'Broute les algues, souvent en bandes nombreuses.', 'Le juvénile est jaune vif.', 'Une lame tranchante de chaque côté de la queue.' ] },
	'ocyurus-chrysurus': { name: 'Vivaneau queue jaune', latin: 'Ocyurus chrysurus', size: 'jusqu\'à 86 cm',
		facts: [ 'Bande jaune du museau à la queue fourchue.', 'Suit volontiers les plongeurs.' ] },
	'caranx-latus': { name: 'Carangue grands yeux', latin: 'Caranx latus', size: 'jusqu\'à 1 m',
		facts: [ 'Œil très grand.', 'Bancs en pleine eau le long du mur.' ] },
	'sparisoma-viride': { name: 'Perroquet feu', latin: 'Sparisoma viride', size: 'jusqu\'à 64 cm',
		facts: [ 'Le mâle adulte est vert ; la jeune femelle brun-rouge.', 'Son bec racle les algues sur le calcaire et produit du sable.' ] },
	'aetobatus-narinari': { name: 'Raie léopard', latin: 'Aetobatus narinari', size: 'envergure jusqu\'à 3 m',
		facts: [ 'Dos sombre semé de points blancs, longue queue fine.', 'Fouille le sable avec son museau et broie les coquillages.', 'Semble voler en battant des ailes.' ] },
	'ginglymostoma-cirratum': { name: 'Requin nourrice', latin: 'Ginglymostoma cirratum', size: 'jusqu\'à 3 m environ',
		facts: [ 'Passe la journée posé au fond, souvent sous un surplomb.', 'Deux barbillons devant la bouche.', 'Aspire ses proies d\'un coup.' ] },
	'sphyraena-barracuda': { name: 'Grand barracuda', latin: 'Sphyraena barracuda', size: 'jusqu\'à 2 m',
		facts: [ 'Reste immobile en pleine eau, puis accélère très vite.', 'Curieux, il suit parfois les plongeurs à distance.', 'Mâchoire garnie de dents pointues.' ] },
	'eretmochelys-imbricata': { name: 'Tortue imbriquée', latin: 'Eretmochelys imbricata', size: 'carapace jusqu\'à 1 m environ', status: 'En danger critique (UICN)',
		facts: [ 'Bec étroit et crochu.', 'Se nourrit surtout d\'éponges.', 'Écailles de la carapace qui se chevauchent.' ] }
};

export default {

	id: 'caribbean',
	name: 'Caraïbes',
	seed: 2804,

	size: 1024,
	zoneSize: 64,
	bounds: { halfSize: 480, softMargin: 12 },
	spawn: { x: - 20, y: - 9, z: 136, yaw: 180, pitch: - 22 },
	mapLabels: { top: 'CÔTE', bottom: 'LE LARGE' },

	water: {
		// Eau des Caraïbes très claire, pauvre en plancton : moins d'absorption, plus de visibilité.
		absorption: [ 0.25, 0.05, 0.022 ],
		visibility: 35,
		scatterTint: [ 0.7, 0.97, 1.0 ],
		temperature: 28,
		waveHeight: 0.3,
		surge: { strength: 10, period: 8, decayDepth: 6 }
	},

	light: {
		day: { elevation: 66, azimuth: 20, sun: [ 1.0, 0.98, 0.92 ], sunIntensity: 3.4, ambient: 0.95 },
		dusk: { elevation: 12, azimuth: 280, sun: [ 1.0, 0.68, 0.4 ], sunIntensity: 1.3, ambient: 0.32 },
		night: { elevation: 40, azimuth: 60, sun: [ 0.55, 0.65, 1.0 ], sunIntensity: 0.05, ambient: 0.02 }
	},

	terrain: {
		// [distance signée au bord du mur (m), altitude y]. Le mur tombe de 18 à 58 m en 5 m.
		profile: [
			[ - 700, - 1.2 ], [ - 640, - 2.2 ], [ - 590, - 4.5 ], [ - 530, - 8 ], [ - 440, - 10 ],
			[ - 330, - 11.5 ], [ - 220, - 13 ], [ - 100, - 15 ], [ - 20, - 17 ], [ - 2, - 18 ],
			[ 0, - 23 ], [ 2, - 40 ], [ 5, - 57 ], [ 14, - 66 ], [ 80, - 75 ], [ 300, - 85 ]
		],
		// Sable : bande derrière le platier, plaine de l'épave.
		sandBands: [ [ - 575, - 495 ], [ - 380, - 290 ] ],
		// Éperons et sillons sur le plateau, perpendiculaires au mur.
		grooves: { from: - 260, to: - 6, spacing: 17, width: 0.32, depth: 1.8 },
		wall: { z: 150, amplitude: 9, frequency: 0.008, noise: 7, spurs: 1.6, spurScale: 0.12 },
		pinnacles: POIS.filter( ( p ) => p.pinnacle ).map( pinnacleOf ),
		detail: { amplitude: 0.7, scale: 0.09, sandAmplitude: 0.2, fine: 0.3, fineScale: 0.45 },
		// Sable corallien très blanc.
		colors: { sand: [ 0.8, 0.76, 0.64 ], reef: [ 0.3, 0.26, 0.2 ], wall: [ 0.32, 0.26, 0.24 ] }
	},

	scatter: {
		gardens: POIS.filter( ( p ) => p.garden ).map( gardenOf ),
		types: [
			// Cornes d'élan et de cerf (Acropora palmata, A. cervicornis) : platier peu profond.
			{ type: 'branching', depth: [ 1, 8 ], maxSlope: 0.6, density: 0.12, clump: 0.6,
				palette: [ [ 0.55, 0.4, 0.2 ], [ 0.6, 0.45, 0.24 ], [ 0.5, 0.38, 0.22 ] ] },
			// Coraux cerveaux et étoilés.
			{ type: 'massive', depth: [ 2, 30 ], maxSlope: 0.75, density: 0.2, wall: 0.06, clump: 0.4,
				palette: [ [ 0.5, 0.45, 0.24 ], [ 0.38, 0.4, 0.22 ], [ 0.52, 0.36, 0.22 ], [ 0.3, 0.36, 0.3 ] ] },
			// Gorgones éventails pourpres et jaunes.
			{ type: 'fan', depth: [ 3, 45 ], maxSlope: 1.0, density: 0.16, wall: 0.24, clump: 0.45,
				palette: [ [ 0.42, 0.15, 0.5 ], [ 0.55, 0.22, 0.6 ], [ 0.62, 0.52, 0.15 ] ] },
			// Gorgones en bougie et plumes (rameaux souples).
			{ type: 'softTree', depth: [ 3, 30 ], maxSlope: 0.8, density: 0.09, clump: 0.5, scale: 1.6,
				palette: [ [ 0.42, 0.28, 0.22 ], [ 0.5, 0.25, 0.45 ], [ 0.6, 0.48, 0.3 ] ] },
			// Éponges-barils géantes, surtout au bord et sur le mur.
			{ type: 'sponge', depth: [ 8, 50 ], maxSlope: 0.95, density: 0.025, wall: 0.1, clump: 0.35, scale: 1.4,
				palette: [ [ 0.45, 0.22, 0.14 ], [ 0.52, 0.3, 0.18 ], [ 0.38, 0.2, 0.2 ] ] },
			// Éponges-tubes et vases (pourpres, jaunes).
			{ type: 'tube', depth: [ 6, 45 ], maxSlope: 1.0, density: 0.05, wall: 0.12, clump: 0.4, palette: 'tube' },
			{ type: 'rock', depth: [ 0, 60 ], maxSlope: 0.6, density: 0.04, wall: 0.08, clump: 0.2, palette: 'rock' },
			// Anémones géantes des Caraïbes (Condylactis), rares.
			{ type: 'anemone', depth: [ 3, 20 ], maxSlope: 0.5, density: 0.006, clump: 0.3,
				palette: [ [ 0.85, 0.75, 0.6 ], [ 0.7, 0.55, 0.6 ] ] },
			// Herbier à Thalassia, sur le sable peu profond.
			{ type: 'seagrass', depth: [ 1, 9 ], maxSlope: 0.3, density: 0.35, clump: 0.5, onSand: true, palette: 'seagrass' }
		]
	},

	residents: [
		{ species: 'chromis-cyanea', from: 'massive', maxHomes: 8, spacing: 5, perHome: 8, lift: 0.9, depth: [ 3, 30 ],
			radius: 1.1, speed: 0.6, fear: 1.6, length: 0.1,
			shape: { height: 0.34, width: 0.12, rings: 6, radial: 6, tail: 1.2 },
			colors: { back: [ 0.1, 0.3, 0.85 ], body: [ 0.15, 0.45, 0.95 ], belly: [ 0.35, 0.55, 0.9 ] } },
		{ species: 'thalassoma-bifasciatum', from: 'softTree', maxHomes: 6, spacing: 6, perHome: 6, lift: 0.5, depth: [ 1, 25 ],
			radius: 1.6, speed: 0.8, fear: 1.5, length: 0.12,
			shape: { height: 0.22, width: 0.1, rings: 6, radial: 6 },
			colors: { back: [ 0.9, 0.85, 0.2 ], body: [ 0.95, 0.88, 0.3 ], belly: [ 0.95, 0.92, 0.7 ] } },
		{ species: 'abudefduf-saxatilis', from: 'rock', maxHomes: 5, spacing: 6, perHome: 5, lift: 0.8, depth: [ 1, 15 ],
			radius: 1.3, speed: 0.5, fear: 1.8, length: 0.16,
			shape: { height: 0.46, width: 0.12, rings: 8, radial: 6 },
			colors: { back: [ 0.85, 0.8, 0.25 ], body: [ 0.85, 0.88, 0.82 ], belly: [ 0.92, 0.92, 0.9 ],
				bars: [ [ 0.2, 0.25 ], [ 0.34, 0.39 ], [ 0.48, 0.53 ], [ 0.62, 0.67 ], [ 0.76, 0.81 ] ], barColor: [ 0.05, 0.05, 0.06 ] } },
		{ species: 'holacanthus-ciliaris', from: 'sponge', maxHomes: 3, spacing: 12, perHome: 1, lift: 0.9, depth: [ 3, 40 ], fixed: true,
			radius: 2, speed: 0.15, fear: 2, length: 0.35,
			shape: { height: 0.7, width: 0.08, rings: 8, radial: 6, dorsal: 1.6 },
			colors: { back: [ 0.25, 0.55, 0.85 ], body: [ 0.55, 0.75, 0.35 ], belly: [ 0.85, 0.8, 0.25 ], fins: [ 0.95, 0.8, 0.1 ] } },
		{ species: 'pomacanthus-paru', from: 'sponge', maxHomes: 2, spacing: 15, perHome: 2, lift: 1.1, depth: [ 3, 40 ], fixed: true,
			radius: 2.4, speed: 0.12, fear: 2, length: 0.35,
			shape: { height: 0.75, width: 0.08, rings: 8, radial: 6, dorsal: 1.5 },
			colors: { back: [ 0.08, 0.08, 0.07 ], body: [ 0.12, 0.11, 0.06 ], belly: [ 0.1, 0.1, 0.08 ], fins: [ 0.5, 0.45, 0.12 ] } },
		// Rascasses volantes : presque immobiles près des rochers.
		{ species: 'pterois-volitans', from: 'rock', maxHomes: 2, spacing: 10, perHome: 1, lift: 0.5, depth: [ 3, 45 ], fixed: true,
			radius: 0.3, speed: 0.05, fear: 1, length: 0.3,
			shape: { height: 0.4, width: 0.12, rings: 8, radial: 6, dorsal: 2.2, tail: 1.1 },
			colors: { back: [ 0.55, 0.2, 0.12 ], body: [ 0.92, 0.85, 0.78 ], belly: [ 0.95, 0.9, 0.85 ], fins: [ 0.7, 0.35, 0.28 ],
				bars: [ [ 0.1, 0.15 ], [ 0.24, 0.29 ], [ 0.38, 0.43 ], [ 0.52, 0.57 ], [ 0.66, 0.71 ], [ 0.8, 0.85 ] ], barColor: [ 0.5, 0.13, 0.07 ] } }
	],

	schools: [
		// Chirurgiens bleus : bandes de brouteurs sur le plateau.
		{ species: 'acanthurus-coeruleus', count: 45, length: 0.25, anchor: [ - 80, - 13, 70 ], radius: 30, aboveFloor: 1, depth: [ 3, 22 ],
			behavior: { perception: 2.5, separation: 0.8, wCoh: 0.5, wAli: 0.5, wHome: 0.3, wWander: 0.3, cruise: 0.4, fear: [ 2, 1.5, 0.5 ], floor: 0.8 },
			shape: { height: 0.5, width: 0.1, rings: 8, radial: 6 },
			colors: { back: [ 0.12, 0.2, 0.6 ], body: [ 0.18, 0.3, 0.75 ], belly: [ 0.25, 0.35, 0.7 ] } },
		// Vivaneaux queue jaune : petit banc qui accompagne le plongeur au mouillage.
		{ species: 'ocyurus-chrysurus', count: 30, length: 0.35, anchor: [ - 20, - 8, 126 ], radius: 8, depth: [ 3, 20 ], escort: 6,
			behavior: { wHome: 0.5, fear: [ 1.5, 1.2, 0.6 ], cruise: 0.45, maxSpeed: 1.8 },
			shape: { height: 0.3, width: 0.11, tail: 1.3 },
			colors: { back: [ 0.45, 0.5, 0.62 ], body: [ 0.95, 0.82, 0.2 ], belly: [ 0.85, 0.82, 0.8 ], fins: [ 0.95, 0.85, 0.15 ] } },
		// Carangues grands yeux : grand banc argenté devant le mur.
		{ species: 'caranx-latus', count: 70, length: 0.6, anchor: [ 340, - 22, 168 ], radius: 22, depth: [ 10, 35 ],
			shape: { height: 0.36, width: 0.11, tail: 1.3 },
			colors: { back: [ 0.4, 0.46, 0.5 ], body: [ 0.75, 0.78, 0.8 ], belly: [ 0.9, 0.9, 0.88 ], fins: [ 0.75, 0.68, 0.3 ] } },
		// Perroquets feu : brouteurs près du fond.
		{ species: 'sparisoma-viride', count: 14, length: 0.4, anchor: [ - 20, - 14, 60 ], radius: 40, aboveFloor: 1.2, depth: [ 2, 25 ],
			behavior: { perception: 2, separation: 1.2, wCoh: 0.05, wAli: 0.1, wHome: 0.3, wWander: 0.5, cruise: 0.35, fear: [ 2, 1.5, 0.5 ], floor: 0.6, drift: 0.3 },
			shape: { height: 0.32, width: 0.15, radial: 8 },
			colors: { back: [ 0.1, 0.45, 0.3 ], body: [ 0.15, 0.55, 0.38 ], belly: [ 0.3, 0.55, 0.4 ], fins: [ 0.85, 0.75, 0.2 ] } }
	],

	animals: [
		// Raies léopards au-dessus de la plaine de sable.
		{ kind: 'ray', model: 'ray', species: 'aetobatus-narinari', poi: 'plaine', count: 2, radius: 70, length: 1.4,
			tune: { depth: [ 5, 13 ] },
			colors: { back: [ 0.07, 0.08, 0.1 ], belly: [ 0.9, 0.9, 0.88 ], spots: [ 0.85, 0.86, 0.84 ] } },
		{ kind: 'ray', model: 'ray', species: 'aetobatus-narinari', poi: 'sillons', count: 1, radius: 60, length: 1.3,
			tune: { depth: [ 8, 15 ] },
			colors: { back: [ 0.07, 0.08, 0.1 ], belly: [ 0.9, 0.9, 0.88 ], spots: [ 0.85, 0.86, 0.84 ] } },
		// Requins nourrices : posés au fond, près de l'épave et sous le surplomb.
		{ kind: 'bottom', species: 'ginglymostoma-cirratum', poi: 'epave', count: 1, radius: 18, length: 2.2, flap: 1.6,
			shape: { height: 0.15, width: 0.17, tail: 1.5, dorsal: 1.4 },
			colors: { back: [ 0.33, 0.27, 0.17 ], body: [ 0.4, 0.33, 0.22 ], belly: [ 0.55, 0.48, 0.36 ] } },
		{ kind: 'bottom', species: 'ginglymostoma-cirratum', poi: 'surplomb-nourrices', count: 2, radius: 25, length: 2,
			flap: 1.6, tune: { depth: [ 12, 24 ] },
			shape: { height: 0.15, width: 0.17, tail: 1.5, dorsal: 1.4 },
			colors: { back: [ 0.33, 0.27, 0.17 ], body: [ 0.4, 0.33, 0.22 ], belly: [ 0.55, 0.48, 0.36 ] } },
		// Grand barracuda : immobile en pleine eau, curieux.
		{ kind: 'curious', species: 'sphyraena-barracuda', poi: 'mouillage', count: 1, radius: 35, length: 1.3, flap: 1.8,
			tune: { cruise: 0.2, depth: [ 3, 15 ], clear: 2.5, curiousChance: 0.6 },
			shape: { height: 0.12, width: 0.1, tail: 1.0, dorsal: 0.8 },
			colors: { back: [ 0.32, 0.38, 0.38 ], body: [ 0.7, 0.73, 0.74 ], belly: [ 0.9, 0.9, 0.9 ] } },
		// Tortues imbriquées : herbier, éponges.
		{ kind: 'turtle', species: 'eretmochelys-imbricata', poi: 'herbier', count: 1, radius: 30, length: 0.8, colors: HAWKSBILL },
		{ kind: 'turtle', species: 'eretmochelys-imbricata', poi: 'eponges-geantes', count: 1, radius: 30, length: 0.85, colors: HAWKSBILL },
		{ kind: 'turtle', species: 'eretmochelys-imbricata', poi: 'gorgones', count: 1, radius: 35, length: 0.8, colors: HAWKSBILL }
	],

	species: SPECIES,
	pois: POIS.filter( ( p ) => p.name ).map( ( { id, name, x, z } ) => ( { id, name, x, z } ) ),
	features: POIS.flatMap( ( p ) => p.features || [] ),

	sounds: [
		{ type: 'boat', x: - 26, y: 0, z: 116, gain: 0.6 },
		{ type: 'surf', x: 0, y: 0, z: - 490, gain: 1.2 },
		{ type: 'surf', x: - 300, y: 0, z: - 490, gain: 1 },
		{ type: 'surf', x: 300, y: 0, z: - 490, gain: 1 },
		{ type: 'crunch', follow: 'sparisoma-viride', gain: 0.8 }
	],

	boat: { x: - 26, z: 116, heading: 75 },
	coast: { direction: 185, distance: 760 }

};
