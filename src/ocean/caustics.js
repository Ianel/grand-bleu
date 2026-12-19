// Caustiques : texture calculée une fois au lancement en traçant réellement la réfraction
// de « photons » à travers une surface ondulée (périodique), puis échantillonnée deux fois
// (min des deux couches qui défilent) dans le colorNode du soleil.

import * as THREE from 'three/webgpu';
import { Fn, texture, vec2, vec3, float, min, mix, smoothstep, max, clamp } from 'three/tsl';
import { createRng } from '../core/rng.js';
import { gameTime } from '../core/loop.js';
import { water } from './waterMedium.js';

const TILE = 5.5; // taille (m) d'un motif de la texture

/** Génère l'intensité des caustiques (Float32Array N×N, moyenne 1). */
export function generateCausticField( N = 256, seed = 7 ) {

	const rng = createRng( seed );
	const waves = [];
	for ( let k = 0; k < 9; k ++ ) {

		// Vecteurs d'onde entiers : la texture est périodique (pas de couture).
		const nx = Math.round( ( rng() * 2 - 1 ) * 5 );
		const ny = Math.round( ( rng() * 2 - 1 ) * 5 );
		if ( nx === 0 && ny === 0 ) continue;
		const f = Math.hypot( nx, ny );
		waves.push( { kx: 2 * Math.PI * nx / N, ky: 2 * Math.PI * ny / N, a: 1 / f, p: rng() * Math.PI * 2 } );

	}

	// Gradient et laplacien analytiques.
	const gx = new Float32Array( N * N ), gy = new Float32Array( N * N );
	let maxLap = 0;
	for ( let y = 0; y < N; y ++ ) for ( let x = 0; x < N; x ++ ) {

		let dx = 0, dy = 0, lap = 0;
		for ( const w of waves ) {

			const ph = w.kx * x + w.ky * y + w.p;
			const c = Math.cos( ph ), s = Math.sin( ph );
			dx += w.a * w.kx * c;
			dy += w.a * w.ky * c;
			lap -= w.a * ( w.kx * w.kx + w.ky * w.ky ) * s;

		}

		gx[ y * N + x ] = dx; gy[ y * N + x ] = dy;
		maxLap = Math.max( maxLap, Math.abs( lap ) );

	}

	// Distance de focalisation : assez grande pour créer des lignes brillantes (fronces).
	const D = 1.6 / maxLap;
	const acc = new Float32Array( N * N );
	const sub = 2;
	const wgt = 1 / ( sub * sub );
	for ( let y = 0; y < N; y ++ ) for ( let x = 0; x < N; x ++ ) {

		const i = y * N + x;
		for ( let sy = 0; sy < sub; sy ++ ) for ( let sx = 0; sx < sub; sx ++ ) {

			const px = x + ( sx + 0.5 ) / sub - gx[ i ] * D;
			const py = y + ( sy + 0.5 ) / sub - gy[ i ] * D;
			const x0 = Math.floor( px ), y0 = Math.floor( py );
			const fx = px - x0, fy = py - y0;
			const xa = ( ( x0 % N ) + N ) % N, xb = ( xa + 1 ) % N;
			const ya = ( ( y0 % N ) + N ) % N, yb = ( ya + 1 ) % N;
			acc[ ya * N + xa ] += wgt * ( 1 - fx ) * ( 1 - fy );
			acc[ ya * N + xb ] += wgt * fx * ( 1 - fy );
			acc[ yb * N + xa ] += wgt * ( 1 - fx ) * fy;
			acc[ yb * N + xb ] += wgt * fx * fy;

		}

	}

	return acc; // moyenne exacte de 1 (conservation de l'énergie)

}

/** Crée la texture et le nœud TSL `causticsAt(positionWorld)` (≈ 1 en moyenne). */
export function createCaustics( { chromatic = false } = {} ) {

	const N = 256;
	const field = generateCausticField( N );
	const data = new Uint8Array( N * N * 4 );
	// Stocké divisé par 4 pour garder la dynamique des lignes brillantes.
	for ( let i = 0; i < N * N; i ++ ) {

		const v = Math.min( 255, Math.round( field[ i ] / 4 * 255 ) );
		data[ i * 4 ] = v; data[ i * 4 + 1 ] = v; data[ i * 4 + 2 ] = v; data[ i * 4 + 3 ] = 255;

	}

	// Moyenne de min(a, b) pour deux échantillons indépendants : sert à renormaliser.
	const rng = createRng( 3 );
	let m = 0;
	for ( let i = 0; i < 20000; i ++ ) {

		m += Math.min( field[ Math.floor( rng() * N * N ) ], field[ Math.floor( rng() * N * N ) ] );

	}

	const norm = 20000 / m;

	const tex = new THREE.DataTexture( data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType );
	tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
	tex.magFilter = THREE.LinearFilter;
	tex.minFilter = THREE.LinearMipmapLinearFilter;
	tex.generateMipmaps = true;
	tex.colorSpace = THREE.NoColorSpace;
	tex.needsUpdate = true;

	const layer = ( uv, lod ) => texture( tex, uv ).level( lod ).r.mul( 4 );

	const causticsAt = Fn( ( [ p ] ) => {

		const depth = max( p.y.negate(), 0 );
		// Point d'entrée de la lumière à la surface, le long du rayon solaire réfracté.
		const entry = p.xz.sub( water.refrDir.xz.mul( p.y.div( water.refrDir.y ) ) );
		const uv = entry.div( TILE );
		const t = gameTime;
		const uvA = uv.add( vec2( t.mul( 0.021 ), t.mul( 0.013 ) ) );
		const uvB = vec2( uv.x.mul( 0.82 ).sub( uv.y.mul( 0.57 ) ), uv.x.mul( 0.57 ).add( uv.y.mul( 0.82 ) ) )
			.mul( 1.21 ).sub( vec2( t.mul( 0.017 ), t.mul( - 0.024 ) ) );
		// Flou croissant avec la profondeur (les caustiques s'élargissent et se diluent).
		const lod = clamp( depth.mul( 0.16 ), 0, 4 );
		let c;
		if ( chromatic ) {

			const o = vec2( 0.004, 0.002 );
			const r = min( layer( uvA.add( o ), lod ), layer( uvB.add( o ), lod ) );
			const g = min( layer( uvA, lod ), layer( uvB, lod ) );
			const b = min( layer( uvA.sub( o ), lod ), layer( uvB.sub( o ), lod ) );
			c = vec3( r, g, b );

		} else {

			c = min( layer( uvA, lod ), layer( uvB, lod ) ).toVec3();

		}

		c = c.mul( norm );
		// Disparaissent vers 20-25 m, inexistantes hors de l'eau.
		const fade = smoothstep( 24, 1.5, depth ).mul( smoothstep( 0, 0.4, depth ) ).mul( water.causticStrength );
		return mix( float( 1 ).toVec3(), c, fade.mul( 0.85 ) );

	} );

	return { texture: tex, causticsAt };

}
