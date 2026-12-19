// Bruit de gradient 2D (simplex) à graine fixe, et bruit fractal.
// Pur JavaScript, sans Three.js : utilisable dans un worker et dans les tests.

import { createRng } from '../core/rng.js';

const F2 = 0.5 * ( Math.sqrt( 3 ) - 1 );
const G2 = ( 3 - Math.sqrt( 3 ) ) / 6;
const GRAD = [ 1, 1, - 1, 1, 1, - 1, - 1, - 1, 1, 0, - 1, 0, 0, 1, 0, - 1 ];

/** Crée une fonction simplex2(x, y) → [-1, 1] déterministe pour une graine. */
export function createSimplex2( seed ) {

	const rng = createRng( seed );
	const perm = new Uint8Array( 512 );
	const p = new Uint8Array( 256 );
	for ( let i = 0; i < 256; i ++ ) p[ i ] = i;
	for ( let i = 255; i > 0; i -- ) {

		const j = Math.floor( rng() * ( i + 1 ) );
		const t = p[ i ]; p[ i ] = p[ j ]; p[ j ] = t;

	}

	for ( let i = 0; i < 512; i ++ ) perm[ i ] = p[ i & 255 ];

	return function simplex2( xin, yin ) {

		const s = ( xin + yin ) * F2;
		const i = Math.floor( xin + s );
		const j = Math.floor( yin + s );
		const t = ( i + j ) * G2;
		const x0 = xin - ( i - t );
		const y0 = yin - ( j - t );
		const i1 = x0 > y0 ? 1 : 0;
		const j1 = x0 > y0 ? 0 : 1;
		const x1 = x0 - i1 + G2;
		const y1 = y0 - j1 + G2;
		const x2 = x0 - 1 + 2 * G2;
		const y2 = y0 - 1 + 2 * G2;
		const ii = i & 255;
		const jj = j & 255;
		let n = 0;

		let t0 = 0.5 - x0 * x0 - y0 * y0;
		if ( t0 > 0 ) {

			const g = ( perm[ ii + perm[ jj ] ] & 7 ) * 2;
			t0 *= t0;
			n += t0 * t0 * ( GRAD[ g ] * x0 + GRAD[ g + 1 ] * y0 );

		}

		let t1 = 0.5 - x1 * x1 - y1 * y1;
		if ( t1 > 0 ) {

			const g = ( perm[ ii + i1 + perm[ jj + j1 ] ] & 7 ) * 2;
			t1 *= t1;
			n += t1 * t1 * ( GRAD[ g ] * x1 + GRAD[ g + 1 ] * y1 );

		}

		let t2 = 0.5 - x2 * x2 - y2 * y2;
		if ( t2 > 0 ) {

			const g = ( perm[ ii + 1 + perm[ jj + 1 ] ] & 7 ) * 2;
			t2 *= t2;
			n += t2 * t2 * ( GRAD[ g ] * x2 + GRAD[ g + 1 ] * y2 );

		}

		return 70 * n;

	};

}

/** Bruit fractal (somme d'octaves) normalisé dans [-1, 1] environ. */
export function fbm2( noise, x, y, octaves = 4, lacunarity = 2, gain = 0.5 ) {

	let sum = 0;
	let amp = 1;
	let norm = 0;
	let f = 1;
	for ( let o = 0; o < octaves; o ++ ) {

		sum += amp * noise( x * f, y * f );
		norm += amp;
		amp *= gain;
		f *= lacunarity;

	}

	return sum / norm;

}
