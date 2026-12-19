// Modèles procéduraux des mammifères marins (provisoires, remplaçables via le manifeste) :
// dauphin (nage par battement vertical de la caudale) et phoque (ondulation du corps).
// Repère local : museau vers +z, dos vers +y, longueur ≈ 1. Couleurs par sommet, attribut flap.

import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Corps fuselé : sections elliptiques le long de z ; profile(u) → [demi-largeur, demi-hauteur, décalage y]. */
function body( profile, color, N = 14, M = 26 ) {

	const pos = [], col = [], idx = [];
	for ( let j = 0; j <= M; j ++ ) {

		const u = j / M, z = - 0.5 + u;
		const [ w, h, dy ] = profile( u );
		for ( let i = 0; i < N; i ++ ) {

			const a = i / N * Math.PI * 2;
			const x = Math.cos( a ) * w, y = Math.sin( a ) * h + dy;
			pos.push( x, y, z );
			col.push( ...color( x, y, z, Math.sin( a ) ) );

		}

	}

	for ( let j = 0; j < M; j ++ ) for ( let i = 0; i < N; i ++ ) {

		const a = j * N + i, b = j * N + ( i + 1 ) % N;
		idx.push( a, b, a + N, b, b + N, a + N );

	}

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	g.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) );
	g.setIndex( idx );
	g.computeVertexNormals();
	return g.toNonIndexed();

}

/** Aileron plat (triangle épaissi) : base de a à b (z), pointe en tip [x, y, z]. */
function fin( za, zb, tip, color, y0 = 0, thick = 0.012 ) {

	const v = [ 0, y0, za, 0, y0, zb, ...tip ];
	const pos = [];
	for ( const s of [ - 1, 1 ] ) for ( let k = 0; k < 9; k += 3 ) pos.push( v[ k ] + s * thick, v[ k + 1 ], v[ k + 2 ] );
	const idx = [ 0, 1, 2, 5, 4, 3, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0 ];
	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	g.setIndex( idx );
	g.computeVertexNormals();
	const out = g.toNonIndexed();
	out.setAttribute( 'color', new THREE.Float32BufferAttribute( new Array( out.attributes.position.count ).fill( color ).flat(), 3 ) );
	return out;

}

function finish( parts ) {

	for ( const g of parts ) {

		for ( const n of Object.keys( g.attributes ) ) if ( ! [ 'position', 'normal', 'color' ].includes( n ) ) g.deleteAttribute( n );
		g.setAttribute( 'flap', new THREE.BufferAttribute( new Float32Array( g.attributes.position.count * 2 ), 2 ) );

	}

	const g = mergeGeometries( parts );
	g.computeBoundingSphere();
	return g;

}

/**
 * Dauphin à long bec (Stenella longirostris) : corps fin, long rostre, dos gris foncé,
 * flanc gris moyen, ventre clair (robe en trois tons), aileron dorsal haut, caudale horizontale.
 */
export function dolphinGeometry( colors = {} ) {

	const dark = colors.back || [ 0.2, 0.22, 0.25 ], mid = colors.side || [ 0.45, 0.47, 0.5 ], light = colors.belly || [ 0.85, 0.83, 0.8 ];
	const parts = [ body( ( u ) => {

		// u = 0 : pédoncule caudal ; u = 1 : bout du rostre.
		const r = u < 0.85 ? 0.075 * Math.pow( Math.sin( Math.PI * Math.min( 1, u / 0.85 ) * 0.92 + 0.1 ), 0.9 ) + 0.01 : 0.022 * ( 1 - ( u - 0.85 ) / 0.15 ) + 0.008;
		const melon = u > 0.72 && u < 0.86 ? 0.012 * Math.sin( ( u - 0.72 ) / 0.14 * Math.PI ) : 0;
		return [ r * 0.85, r + melon, u > 0.85 ? - 0.02 : 0 ];

	}, ( x, y, z, s ) => ( s > 0.35 ? dark : s > - 0.3 ? mid : light ) ) ];
	parts.push( fin( - 0.02, - 0.17, [ 0, 0.2, - 0.18 ], dark, 0.06 ) );               // dorsale
	for ( const side of [ - 1, 1 ] ) {

		const p = fin( 0.22, 0.14, [ 0, - 0.03, 0.1 ], mid, 0 );                         // pectorale
		p.rotateZ( side * 1.25 );
		p.translate( side * 0.05, - 0.04, 0 );
		parts.push( p );
		const c = fin( - 0.44, - 0.5, [ 0, 0.13, - 0.56 ], dark, 0 );                     // caudale (horizontale)
		c.rotateZ( side * Math.PI / 2 );
		parts.push( c );

	}

	return finish( parts );

}

/**
 * Phoque moine (Neomonachus schauinslandi) : corps massif gris, ventre crème, tête ronde,
 * museau court, nageoires antérieures courtes, postérieures en éventail.
 */
export function sealGeometry( colors = {} ) {

	const back = colors.back || [ 0.36, 0.36, 0.35 ], belly = colors.belly || [ 0.7, 0.66, 0.56 ];
	const parts = [ body( ( u ) => {

		const r = u < 0.78 ? 0.13 * Math.pow( Math.sin( Math.PI * ( u * 0.82 + 0.08 ) ), 0.7 ) + 0.02 : 0.085 - ( u - 0.78 ) * 0.25;
		const neck = u > 0.68 && u < 0.8 ? - 0.012 * Math.sin( ( u - 0.68 ) / 0.12 * Math.PI ) : 0;
		return [ r * 0.95 + neck, r * 0.85 + neck, 0 ];

	}, ( x, y, z, s ) => ( s > - 0.2 ? back : belly ) ) ];
	for ( const side of [ - 1, 1 ] ) {

		const f = fin( 0.24, 0.12, [ 0, - 0.1, 0.12 ], back, 0, 0.015 );                // antérieure
		f.rotateZ( side * 0.9 );
		f.translate( side * 0.07, - 0.06, 0 );
		parts.push( f );
		const h = fin( - 0.46, - 0.5, [ 0, 0.11, - 0.64 ], back, 0, 0.01 );              // postérieure
		h.rotateZ( side * 1.35 );
		parts.push( h );

	}

	const eyeL = new THREE.SphereGeometry( 0.014, 6, 4 );
	for ( const side of [ - 1, 1 ] ) {

		const e = eyeL.clone().translate( side * 0.06, 0.03, 0.42 ).toNonIndexed();
		e.setAttribute( 'color', new THREE.Float32BufferAttribute( new Array( e.attributes.position.count ).fill( [ 0.03, 0.03, 0.03 ] ).flat(), 3 ) );
		parts.push( e );

	}

	return finish( parts );

}
