// Types de flore : palettes, souplesse, échelle, collision, orientation (données pures,
// partagées par le placement dans le worker et par les matériaux sur le fil principal).

export const PALETTES = {
	acropora: [ [ 0.45, 0.35, 0.22 ], [ 0.32, 0.2, 0.36 ], [ 0.16, 0.3, 0.42 ], [ 0.42, 0.4, 0.17 ] ],
	table: [ [ 0.36, 0.3, 0.17 ], [ 0.24, 0.3, 0.2 ], [ 0.42, 0.34, 0.25 ] ],
	porites: [ [ 0.5, 0.4, 0.18 ], [ 0.36, 0.24, 0.36 ], [ 0.3, 0.36, 0.2 ], [ 0.46, 0.32, 0.24 ] ],
	gorgonian: [ [ 0.62, 0.1, 0.06 ], [ 0.7, 0.3, 0.05 ], [ 0.46, 0.14, 0.42 ], [ 0.66, 0.55, 0.15 ] ],
	sponge: [ [ 0.42, 0.12, 0.26 ], [ 0.56, 0.25, 0.08 ], [ 0.3, 0.22, 0.15 ] ],
	rock: [ [ 0.22, 0.2, 0.16 ], [ 0.2, 0.21, 0.15 ], [ 0.26, 0.2, 0.2 ] ],
	leather: [ [ 0.62, 0.55, 0.3 ], [ 0.5, 0.52, 0.32 ], [ 0.66, 0.6, 0.45 ] ],
	softTree: [ [ 0.85, 0.2, 0.45 ], [ 0.6, 0.18, 0.7 ], [ 0.9, 0.35, 0.15 ], [ 0.95, 0.85, 0.75 ] ],
	anemone: [ [ 0.85, 0.75, 0.45 ], [ 0.55, 0.75, 0.45 ], [ 0.85, 0.5, 0.6 ] ],
	clam: [ [ 0.15, 0.4, 0.85 ], [ 0.2, 0.65, 0.55 ], [ 0.45, 0.25, 0.7 ], [ 0.55, 0.6, 0.2 ] ],
	seagrass: [ [ 0.28, 0.42, 0.14 ], [ 0.36, 0.44, 0.16 ], [ 0.42, 0.4, 0.18 ] ],
	tube: [ [ 0.42, 0.18, 0.55 ], [ 0.75, 0.6, 0.15 ], [ 0.55, 0.3, 0.12 ] ]
};

// sway : amplitude de houle ; scale : [min, max] ; collide : [hauteur du centre, rayon] × échelle ;
// up : 0 = suit la pente, 1 = vertical ; double : double face.
export const TYPES = {
	branching: { sway: 0.08, scale: [ 0.5, 1.3 ], collide: [ 0.4, 0.6 ], up: 0.3 },
	table: { sway: 0, scale: [ 0.7, 1.6 ], collide: [ 0.4, 0.9 ], up: 0.15 },
	massive: { sway: 0, scale: [ 0.5, 2.2 ], collide: [ 0.22, 0.5 ], up: 0.5 },
	fan: { sway: 1, scale: [ 0.6, 1.5 ], collide: null, up: 0.4, double: true },
	sponge: { sway: 0, scale: [ 0.5, 1.3 ], collide: [ 0.5, 0.45 ], up: 0.3 },
	rock: { sway: 0, scale: [ 0.5, 2.4 ], collide: [ 0.2, 0.55 ], up: 1 },
	leather: { sway: 0.5, scale: [ 0.6, 1.5 ], collide: [ 0.3, 0.4 ], up: 0.5, double: true },
	softTree: { sway: 0.8, scale: [ 0.4, 1.1 ], collide: null, up: 0.3 },
	anemone: { sway: 4, scale: [ 0.7, 1.5 ], collide: null, up: 0.7 },
	clam: { sway: 0, scale: [ 0.5, 1.4 ], collide: [ 0.15, 0.3 ], up: 0.8, double: true },
	seagrass: { sway: 1.6, scale: [ 0.6, 1.3 ], collide: null, up: 1, double: true },
	tube: { sway: 0, scale: [ 0.6, 1.4 ], collide: [ 0.4, 0.22 ], up: 0.75, double: true }
};

/** Garde une instance selon la densité de la qualité (sous-échantillonnage déterministe). */
export function keepInstance( i, density ) {

	return ( ( Math.imul( i + 1, 2654435761 ) >>> 0 ) % 1000 ) < density * 1000;

}
