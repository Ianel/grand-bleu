// Maillage du relief d'une zone (pur JavaScript, exécuté dans le worker des zones).
// Grille régulière, normales par différences centrées (une rangée de bord en plus, pour
// des normales continues d'une zone à l'autre), couleurs par sommet (sable, récif, paroi),
// et « jupe » verticale sur le pourtour qui masque les fentes entre niveaux de détail.

import { createSimplex2, fbm2 } from './noise.js';

const SAND = [ 0.62, 0.56, 0.44 ];
const REEF = [ 0.2, 0.18, 0.13 ];
const ALGAE = [ 0.17, 0.2, 0.11 ];
const CORALLINE = [ 0.36, 0.2, 0.24 ];
const WALL = [ 0.16, 0.14, 0.13 ];

const patchNoise = new Map();

/** Index de la grille (n × n cases) et de la jupe : identique pour toutes les zones de même résolution. */
export function terrainIndex( n ) {

	const v = n + 1;
	const ring = 4 * n;
	const total = v * v + ring;
	const idx = total > 65535 ? new Uint32Array( n * n * 6 + ring * 12 ) : new Uint16Array( n * n * 6 + ring * 12 );
	let k = 0;
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		const a = j * v + i, b = a + 1, c = a + v, d = c + 1;
		idx[ k ++ ] = a; idx[ k ++ ] = c; idx[ k ++ ] = b;
		idx[ k ++ ] = b; idx[ k ++ ] = c; idx[ k ++ ] = d;

	}

	// Jupe : deux triangles par segment du pourtour, dans les deux sens (visible des deux côtés).
	const border = borderLoop( n );
	for ( let r = 0; r < ring; r ++ ) {

		const a = border[ r ], b = border[ ( r + 1 ) % ring ];
		const as = v * v + r, bs = v * v + ( r + 1 ) % ring;
		idx[ k ++ ] = a; idx[ k ++ ] = as; idx[ k ++ ] = b;
		idx[ k ++ ] = b; idx[ k ++ ] = as; idx[ k ++ ] = bs;
		idx[ k ++ ] = a; idx[ k ++ ] = b; idx[ k ++ ] = as;
		idx[ k ++ ] = b; idx[ k ++ ] = bs; idx[ k ++ ] = as;

	}

	return idx;

}

function borderLoop( n ) {

	const v = n + 1, out = [];
	for ( let i = 0; i < n; i ++ ) out.push( i );                     // bord z0, x croissant
	for ( let j = 0; j < n; j ++ ) out.push( j * v + n );             // bord x1, z croissant
	for ( let i = n; i > 0; i -- ) out.push( n * v + i );             // bord z1, x décroissant
	for ( let j = n; j > 0; j -- ) out.push( j * v );                 // bord x0, z décroissant
	return out;

}

/**
 * Sommets d'une zone : positions, normales, couleurs (Float32Array), jupe comprise.
 * @param {number} n - nombre de cases par côté (size / pas)
 */
export function buildZoneTerrain( hf, seed, x0, z0, size, n ) {

	const step = size / n;
	const v = n + 1, w = n + 3;
	// Hauteurs avec une rangée de bord (indices -1 … n+1).
	const H = new Float32Array( w * w );
	for ( let j = 0; j < w; j ++ ) for ( let i = 0; i < w; i ++ ) H[ j * w + i ] = hf.height( x0 + ( i - 1 ) * step, z0 + ( j - 1 ) * step );

	const ring = 4 * n;
	const count = v * v + ring;
	const pos = new Float32Array( count * 3 ), nor = new Float32Array( count * 3 ), col = new Float32Array( count * 3 );
	if ( ! patchNoise.has( seed ) ) patchNoise.set( seed, createSimplex2( seed + 51 ) );
	const nPatch = patchNoise.get( seed );
	const C = hf.colors || {};
	const SANDc = C.sand || SAND, REEFc = C.reef || REEF, ALGAEc = C.algae || ALGAE, WALLc = C.wall || WALL;

	for ( let j = 0; j < v; j ++ ) for ( let i = 0; i < v; i ++ ) {

		const x = x0 + i * step, z = z0 + j * step;
		const c0 = ( j + 1 ) * w + ( i + 1 );
		const y = H[ c0 ];
		let nx = H[ c0 - 1 ] - H[ c0 + 1 ], ny = 2 * step, nz = H[ c0 - w ] - H[ c0 + w ];
		const l = Math.hypot( nx, ny, nz );
		nx /= l; ny /= l; nz /= l;
		const o = ( j * v + i ) * 3;
		pos[ o ] = x; pos[ o + 1 ] = y; pos[ o + 2 ] = z;
		nor[ o ] = nx; nor[ o + 1 ] = ny; nor[ o + 2 ] = nz;

		const sand = hf.sandiness( x, z );
		const steep = 1 - ny;
		// Sous un tunnel : fond assombri (pas d'ombres portées dans le moteur).
		const shadow = 1 - 0.9 * hf.covered( x, z );
		const patch = fbm2( nPatch, x * 0.08, z * 0.08, 3 );
		for ( let k = 0; k < 3; k ++ ) {

			// Récif : roche à algues gazonnantes, plaques d'algues calcaires roses ; paroi plus sombre.
			let reef = REEFc[ k ] + ( ALGAEc[ k ] - REEFc[ k ] ) * Math.max( 0, patch );
			reef += ( CORALLINE[ k ] - reef ) * Math.max( 0, - patch - 0.2 ) * 1.5;
			reef += ( WALLc[ k ] - reef ) * Math.min( 1, steep * 1.6 );
			col[ o + k ] = ( reef + ( SANDc[ k ] - reef ) * sand * ( 1 - Math.min( 1, steep * 2 ) ) ) * shadow;

		}

	}

	// Jupe : copies du pourtour, abaissées (profondeur selon le pas).
	const drop = step * 1.5 + 0.5;
	const border = borderLoop( n );
	for ( let r = 0; r < ring; r ++ ) {

		const src = border[ r ] * 3, dst = ( v * v + r ) * 3;
		pos[ dst ] = pos[ src ]; pos[ dst + 1 ] = pos[ src + 1 ] - drop; pos[ dst + 2 ] = pos[ src + 2 ];
		for ( let k = 0; k < 3; k ++ ) { nor[ dst + k ] = nor[ src + k ]; col[ dst + k ] = col[ src + k ]; }

	}

	return { positions: pos, normals: nor, colors: col };

}
