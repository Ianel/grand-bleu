// Corps de poisson profilé procédural (longueur 1, museau vers +z), nageoires comprises.
// Couleurs par sommet : dos, flancs, ventre, et bandes transversales facultatives
// (bars : [[début, fin], …] le long du corps, 0 = museau, 1 = queue ; couleur barColor).

import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function fishGeometry( { back, body, belly, bars = null, barColor = [ 0.95, 0.95, 0.92 ], fins = null, spots = null, spotDensity = 14 }, { height = 0.26, width = 0.12, rings = 10, radial = 8, tail: tailScale = 1, dorsal: dorsalScale = 1 } = {} ) {

	const pos = [], col = [], idx = [];
	// Profil : hauteur et largeur le long du corps (z de +0.5 museau à -0.5 pédoncule).
	for ( let r = 0; r <= rings; r ++ ) {

		const u = r / rings;
		const z = 0.5 - u * 0.82;
		const shape = Math.sin( Math.PI * Math.pow( u, 0.75 ) ) * ( 1 - u * 0.55 ) + 0.03;
		const h = height * 0.5 * shape;
		const w = width * 0.5 * shape;
		for ( let s = 0; s < radial; s ++ ) {

			const a = ( s / radial ) * Math.PI * 2;
			const y = Math.cos( a ) * h;
			const x = Math.sin( a ) * w;
			pos.push( x, y, z );
			// Couleurs : bande jaune sur l'arrière du dos (fusilier), bleu sur les flancs, ventre clair.
			const t = Math.cos( a );
			let c;
			if ( t > 0.55 && u > 0.35 ) c = back;
			else if ( t < - 0.35 ) c = belly;
			else c = body;
			if ( bars ) for ( const [ b0, b1 ] of bars ) if ( u >= b0 && u <= b1 ) c = barColor;
			// Taches claires sur le dos et les flancs (requin-baleine) : grille décalée, par sommet.
			if ( spots && t > - 0.2 && Math.sin( u * spotDensity * Math.PI ) * Math.sin( a * spotDensity * 0.5 + ( Math.floor( u * spotDensity ) % 2 ) * 1.6 ) > 0.8 ) c = spots;
			col.push( c[ 0 ], c[ 1 ], c[ 2 ] );

		}

	}

	for ( let r = 0; r < rings; r ++ ) for ( let s = 0; s < radial; s ++ ) {

		const a = r * radial + s, b = r * radial + ( s + 1 ) % radial;
		const c = a + radial, d = b + radial;
		idx.push( a, c, b, b, c, d );

	}

	const bodyGeo = new THREE.BufferGeometry();
	bodyGeo.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	bodyGeo.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) );
	bodyGeo.setIndex( idx );
	bodyGeo.computeVertexNormals();

	// Nageoire caudale fourchue (couleur du dos) et dorsale.
	const tail = new THREE.BufferGeometry();
	const tz = - 0.32;
	tail.setAttribute( 'position', new THREE.Float32BufferAttribute( [
		0, 0, tz, 0, 0.16 * tailScale, - 0.32 - 0.24 * tailScale, 0, 0.02, - 0.44,
		0, 0, tz, 0, - 0.02, - 0.44, 0, - 0.16 * tailScale, - 0.32 - 0.24 * tailScale
	], 3 ) );
	const tc = fins || back;
	tail.setAttribute( 'color', new THREE.Float32BufferAttribute( Array( 6 ).fill( tc ).flat(), 3 ) );
	tail.setAttribute( 'normal', new THREE.Float32BufferAttribute( Array( 6 ).fill( [ 1, 0, 0 ] ).flat(), 3 ) );
	const dorsal = new THREE.BufferGeometry();
	dorsal.setAttribute( 'position', new THREE.Float32BufferAttribute( [
		0, height * 0.45, 0.15, 0, height * 0.45 + 0.17 * height * dorsalScale + 0.04 * ( dorsalScale - 1 ), 0.0, 0, height * 0.38, - 0.18
	], 3 ) );
	dorsal.setAttribute( 'color', new THREE.Float32BufferAttribute( Array( 3 ).fill( fins || body ).flat(), 3 ) );
	dorsal.setAttribute( 'normal', new THREE.Float32BufferAttribute( Array( 3 ).fill( [ 1, 0, 0 ] ).flat(), 3 ) );

	return mergeGeometries( [ bodyGeo.toNonIndexed(), tail, dorsal ] );

}
