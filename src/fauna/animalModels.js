// Modèles procéduraux des animaux remarquables (provisoires, remplaçables par des modèles
// via assets/manifest.json) et leur animation de nage dans le vertex shader :
// battement des nageoires pectorales de la tortue, ailes de la raie, ondulation des poissons.
// Repère local : museau vers +z, dos vers +y, longueur ≈ 1 (mise à l'échelle par l'animal).

import * as THREE from 'three/webgpu';
import { attribute, uniform, positionLocal, sin, cos, smoothstep, abs, vec3, float, max } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fishGeometry } from './fishGeometry.js';

function paint( g, fn, flap = [ 0, 0 ] ) {

	g.deleteAttribute( 'uv' );
	const p = g.attributes.position;
	const c = new Float32Array( p.count * 3 ), f = new Float32Array( p.count * 2 );
	for ( let i = 0; i < p.count; i ++ ) {

		const rgb = fn( p.getX( i ), p.getY( i ), p.getZ( i ) );
		c.set( rgb, i * 3 );
		f[ i * 2 ] = flap[ 0 ]; f[ i * 2 + 1 ] = flap[ 1 ];

	}

	g.setAttribute( 'color', new THREE.BufferAttribute( c, 3 ) );
	g.setAttribute( 'flap', new THREE.BufferAttribute( f, 2 ) );
	return g.index ? g.toNonIndexed() : g;

}

/**
 * Tortue (verte par défaut) : carapace, plastron, tête, quatre nageoires.
 * colors : { shell, plastron, skin } (tortue imbriquée : carapace ambrée marbrée).
 */
export function turtleGeometry( colors = {} ) {

	const SH = colors.shell || [ 0.3, 0.21, 0.1 ], PL = colors.plastron || [ 0.62, 0.56, 0.34 ], SK = colors.skin || [ 0.38, 0.35, 0.27 ];

	const parts = [];
	// Carapace : ellipsoïde aplati, écailles suggérées par des sillons de couleur.
	const shell = new THREE.SphereGeometry( 0.5, 20, 10 );
	shell.scale( 0.82, 0.34, 1 );
	const sp = shell.attributes.position;
	for ( let i = 0; i < sp.count; i ++ ) if ( sp.getY( i ) < 0 ) sp.setY( i, sp.getY( i ) * 0.35 );
	shell.computeVertexNormals();
	parts.push( paint( shell, ( x, y, z ) => {

		if ( y < 0.01 ) return PL;                                    // plastron
		// Écailles : sillons sombres et marbrures rayonnantes.
		const groove = Math.abs( Math.sin( x * 9 ) ) < 0.16 || Math.abs( Math.sin( z * 7 + 0.5 ) ) < 0.14;
		const mottle = 0.75 + 0.25 * Math.sin( x * 37 + z * 23 ) * Math.sin( z * 31 - x * 11 );
		const k = ( groove ? 0.45 : 1 ) * mottle;
		return [ SH[ 0 ] * k, SH[ 1 ] * k, SH[ 2 ] * k ];

	} ) );
	// Tête et cou.
	const head = new THREE.SphereGeometry( 0.1, 10, 8 );
	head.scale( 0.95, 0.8, 1.3 );
	head.translate( 0, 0.02, 0.6 );
	parts.push( paint( head, () => SK.map( ( v ) => v * 0.95 ) ) );
	const neck = new THREE.CylinderGeometry( 0.07, 0.09, 0.16, 8 );
	neck.rotateX( Math.PI / 2 );
	neck.translate( 0, 0.01, 0.5 );
	parts.push( paint( neck, () => SK.map( ( v ) => v * 1.05 ) ) );
	// Nageoires : palettes aplaties. flap = [côté, amplitude].
	for ( const side of [ - 1, 1 ] ) {

		const front = new THREE.SphereGeometry( 0.5, 12, 6 );
		front.scale( 0.62, 0.05, 0.17 );
		front.rotateY( side * 0.45 );
		front.translate( side * 0.55, - 0.02, 0.16 );
		parts.push( paint( front, ( x ) => ( Math.abs( x ) > 0.8 ? SK.map( ( v ) => v * 1.3 ) : SK ), [ side, 1 ] ) );
		const rear = new THREE.SphereGeometry( 0.5, 10, 5 );
		rear.scale( 0.28, 0.04, 0.14 );
		rear.rotateY( - side * 0.6 );
		rear.translate( side * 0.3, - 0.02, - 0.42 );
		parts.push( paint( rear, () => SK, [ side, 0.35 ] ) );

	}

	const g = mergeGeometries( parts );
	g.computeBoundingSphere();
	return g;

}

/**
 * Raie (aigle de mer…) : disque en losange aux ailes pointues, tête marquée, longue queue fine.
 * Envergure ≈ 1,6, museau vers +z. colors : { back, belly, spots } ; spots : points clairs du dos.
 * shape : { tail (longueur, 1,3 par défaut), horns (lobes céphaliques de la manta), shoulder
 * (marque claire en V des épaules de la manta) }.
 */
export function rayGeometry( colors = {}, shape = {} ) {

	const back = colors.back || [ 0.12, 0.13, 0.15 ], belly = colors.belly || [ 0.85, 0.85, 0.82 ], spot = colors.spots || null;
	const N = 18, M = 22;
	const pos = [], col = [], idx = [];
	// Sections le long de z (de la base de la queue au museau) : demi-envergure et épaisseur.
	for ( let j = 0; j <= M; j ++ ) {

		const z = - 0.38 + 0.8 * j / M;
		const u = ( z + 0.38 ) / 0.8; // 0 à l'arrière, 1 au museau
		// Ailes : plus larges un peu en avant du milieu, bord d'attaque arrondi, arrière en pointe.
		const hw = 0.8 * Math.pow( Math.sin( Math.PI * Math.min( 1, u * 1.08 ) ), 1.6 ) * ( u < 0.62 ? 1 : 1 - ( u - 0.62 ) * 1.6 ) + 0.06;
		const ht = 0.07 * Math.sin( Math.PI * u ) + 0.012;
		for ( let i = 0; i < N; i ++ ) {

			const a = i / N * Math.PI * 2;
			const cx = Math.cos( a ), sy = Math.sin( a );
			const x = cx * hw;
			// Bord fin, corps épais au centre.
			const y = sy * ht * Math.pow( 1 - Math.min( 1, Math.abs( cx ) ), 0.6 ) + 0.01;
			pos.push( x, y, z );
			let c = sy >= 0 ? back : belly;
			if ( sy >= 0 && spot ) {

				const sx = x * 14, sz = z * 14;
				const d = Math.hypot( sx - Math.round( sx + Math.round( sz ) * 0.5 ) + Math.round( sz ) * 0.5, sz - Math.round( sz ) );
				if ( d < 0.28 && Math.abs( x ) < hw * 0.92 ) c = spot;

			}

			// Manta : épaules claires en V, de part et d'autre de la tête.
			if ( sy >= 0 && shape.shoulder && u > 0.45 && u < 0.85 && Math.abs( x ) > 0.12 && Math.abs( x ) < 0.5 - ( 0.85 - u ) * 0.6 ) c = shape.shoulder;
			col.push( ...c );

		}

	}

	for ( let j = 0; j < M; j ++ ) for ( let i = 0; i < N; i ++ ) {

		const a = j * N + i, b = j * N + ( i + 1 ) % N, c = a + N, d = b + N;
		idx.push( a, c, b, b, c, d );

	}

	const disc = new THREE.BufferGeometry();
	disc.setAttribute( 'position', new THREE.Float32BufferAttribute( pos, 3 ) );
	disc.setAttribute( 'color', new THREE.Float32BufferAttribute( col, 3 ) );
	disc.setAttribute( 'uv', new THREE.Float32BufferAttribute( new Float32Array( pos.length / 3 * 2 ), 2 ) );
	disc.setIndex( idx );
	disc.computeVertexNormals();
	const parts = [ paint( disc, ( x, y ) => y >= 0.01 ? back : belly ) ];
	// La couleur peinte efface les points : on remet les couleurs calculées.
	parts[ 0 ].attributes.color.array.set( disc.toNonIndexed().attributes.color.array );
	// Tête arrondie qui dépasse du disque, et queue longue et fine.
	const head = new THREE.SphereGeometry( 0.06, 10, 6 );
	head.scale( 1.1, 0.75, 1.4 );
	head.translate( 0, 0.02, 0.44 );
	parts.push( paint( head, () => back ) );
	const tl = shape.tail ?? 1.3;
	const tail = new THREE.CylinderGeometry( 0.004, 0.016, tl, 5 );
	tail.rotateX( Math.PI / 2 );
	tail.translate( 0, 0.015, - 0.37 - tl / 2 );
	parts.push( paint( tail, () => back ) );
	if ( shape.horns ) for ( const side of [ - 1, 1 ] ) {

		// Lobes céphaliques : palettes roulées vers l'avant, de chaque côté de la bouche.
		const h = new THREE.SphereGeometry( 0.5, 8, 5 );
		h.scale( 0.035, 0.02, 0.13 );
		h.rotateY( - side * 0.15 );
		h.translate( side * 0.085, 0.0, 0.5 );
		parts.push( paint( h, () => back ) );

	}
	const g = mergeGeometries( parts );
	g.computeBoundingSphere();
	return g;

}

/** Poisson générique (napoléon, requin…) avec l'attribut flap neutre. */
export function animalFishGeometry( colors, shape ) {

	const g = fishGeometry( colors, shape );
	g.setAttribute( 'flap', new THREE.BufferAttribute( new Float32Array( g.attributes.position.count * 2 ), 2 ) );
	g.computeBoundingSphere();
	return g;

}

/**
 * Matériau d'un animal : un par individu (uniformes propres), même graphe de nœuds pour
 * tous (un seul shader compilé). phase : cycle de nage cumulé ; amp : ampleur (0 = repos).
 */
export function animalMaterial( kind ) {

	const phase = uniform( 0 ), amp = uniform( 1 );
	const m = new THREE.MeshStandardNodeMaterial( { roughness: kind === 'turtle' ? 0.7 : 0.5, metalness: 0, vertexColors: true, side: THREE.DoubleSide } );
	m.name = 'Animal.' + kind; // kind : modèle (turtle, ray, fish)
	const flap = attribute( 'flap', 'vec2' );
	const p = positionLocal;
	if ( kind === 'turtle' ) {

		// Battement : les nageoires pivotent autour de l'épaule (|x| ≈ 0,3), en décalé avant/arrière.
		const lever = max( abs( p.x ).sub( 0.3 ), 0 );
		const front = smoothstep( 0.5, 0.9, flap.y );
		const a = sin( phase.add( front.oneMinus().mul( 1.6 ) ) ).mul( flap.y.mul( 0.7 ) ).mul( amp );
		m.positionNode = p.add( vec3( lever.mul( cos( a ).sub( 1 ) ).mul( flap.x ), lever.mul( sin( a ) ), lever.mul( sin( phase ).mul( 0.25 ).mul( front ) ).mul( amp ) ) );

	} else if ( kind === 'ray' ) {

		// Ailes : vague de l'épaule vers la pointe, en léger retard (vol lent) ; queue qui suit.
		const lever = max( abs( p.x ).sub( 0.1 ), 0 );
		const wave = sin( phase.sub( lever.mul( 2.2 ) ) ).mul( lever ).mul( 0.42 ).mul( amp );
		const tail = smoothstep( - 0.4, - 2, p.z ).mul( sin( phase.mul( 0.5 ).add( p.z.mul( 3 ) ) ) ).mul( 0.05 );
		m.positionNode = p.add( vec3( tail, wave, 0 ) );

	} else if ( kind === 'dolphin' ) {

		// Battement vertical du pédoncule et de la caudale (cétacé), le corps avant reste droit.
		const amount = smoothstep( 0.05, - 0.55, p.z ).mul( 0.16 ).mul( amp );
		m.positionNode = p.add( vec3( 0, sin( phase.add( p.z.mul( float( 3 ) ) ) ).mul( amount ), 0 ) );

	} else {

		// Ondulation latérale, plus ample vers la queue.
		const amount = smoothstep( 0.3, - 0.55, p.z ).mul( 0.1 ).add( 0.01 ).mul( amp );
		m.positionNode = p.add( vec3( sin( phase.add( p.z.mul( float( 6 ) ) ) ).mul( amount ), 0, 0 ) );

	}

	m.userData.phase = phase;
	m.userData.amp = amp;
	return m;

}
