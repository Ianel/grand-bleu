// Générateurs pseudo-aléatoires déterministes (aucune dépendance : utilisable dans un worker).

/** Générateur mulberry32 : renvoie une fonction donnant un flottant dans [0, 1). */
export function createRng( seed ) {

	let a = seed >>> 0;
	return function rng() {

		a = ( a + 0x6D2B79F5 ) >>> 0;
		let t = a;
		t = Math.imul( t ^ ( t >>> 15 ), t | 1 );
		t ^= t + Math.imul( t ^ ( t >>> 7 ), t | 61 );
		return ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296;

	};

}

/** Hachage entier 2D → flottant [0, 1), stable. */
export function hash2( x, y, seed = 0 ) {

	let h = Math.imul( x | 0, 374761393 ) + Math.imul( y | 0, 668265263 ) + Math.imul( seed | 0, 2246822519 );
	h = Math.imul( h ^ ( h >>> 13 ), 1274126177 );
	h ^= h >>> 16;
	return ( h >>> 0 ) / 4294967296;

}

/** Tirage dans [min, max). */
export function range( rng, min, max ) {

	return min + ( max - min ) * rng();

}
