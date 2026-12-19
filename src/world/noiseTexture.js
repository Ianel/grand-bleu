// Texture de bruit périodique (256², 4 octaves dans R, G, B, A), calculée une fois.
// Remplace les bruits de Perlin évalués par pixel : sur Intel HD 620, 7 appels à
// mx_noise_float sur le relief coûtaient ~40 ms par image en 1080p.

import * as THREE from 'three/webgpu';
import { createRng } from '../core/rng.js';

function valueNoiseChannel( size, period, rng ) {

	const lattice = new Float32Array( period * period );
	for ( let i = 0; i < lattice.length; i ++ ) lattice[ i ] = rng();
	const out = new Float32Array( size * size );
	const step = period / size;
	for ( let y = 0; y < size; y ++ ) for ( let x = 0; x < size; x ++ ) {

		const fx = x * step, fy = y * step;
		const x0 = Math.floor( fx ), y0 = Math.floor( fy );
		let tx = fx - x0, ty = fy - y0;
		tx = tx * tx * tx * ( tx * ( tx * 6 - 15 ) + 10 );
		ty = ty * ty * ty * ( ty * ( ty * 6 - 15 ) + 10 );
		const x1 = ( x0 + 1 ) % period, y1 = ( y0 + 1 ) % period;
		const a = lattice[ y0 * period + x0 ], b = lattice[ y0 * period + x1 ];
		const c = lattice[ y1 * period + x0 ], d = lattice[ y1 * period + x1 ];
		out[ y * size + x ] = ( a + ( b - a ) * tx ) * ( 1 - ty ) + ( c + ( d - c ) * tx ) * ty;

	}

	return out;

}

let cached = null;

/** R : motifs de ~1/8 de la tuile, G : 1/16, B : 1/32, A : 1/64. Valeurs dans [0, 1]. */
export function getNoiseTexture() {

	if ( cached ) return cached;
	const size = 256;
	const rng = createRng( 4242 );
	const channels = [ 8, 16, 32, 64 ].map( ( p ) => valueNoiseChannel( size, p, rng ) );
	const data = new Uint8Array( size * size * 4 );
	for ( let i = 0; i < size * size; i ++ ) {

		for ( let c = 0; c < 4; c ++ ) data[ i * 4 + c ] = Math.round( channels[ c ][ i ] * 255 );

	}

	const tex = new THREE.DataTexture( data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType );
	tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
	tex.magFilter = THREE.LinearFilter;
	tex.minFilter = THREE.LinearMipmapLinearFilter;
	tex.generateMipmaps = true;
	tex.colorSpace = THREE.NoColorSpace;
	tex.needsUpdate = true;
	cached = tex;
	return tex;

}
