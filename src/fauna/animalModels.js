// Modèles procéduraux des animaux remarquables (provisoires, remplaçables par des modèles
// via assets/manifest.json) et leur animation de nage dans le vertex shader :
// battement des nageoires pectorales de la tortue, ondulation latérale des poissons.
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

/** Tortue verte (Chelonia mydas) : carapace, plastron, tête, quatre nageoires. */
export function turtleGeometry() {

	const parts = [];
	// Carapace : ellipsoïde aplati, écailles suggérées par des sillons de couleur.
	const shell = new THREE.SphereGeometry( 0.5, 20, 10 );
	shell.scale( 0.82, 0.34, 1 );
	const sp = shell.attributes.position;
	for ( let i = 0; i < sp.count; i ++ ) if ( sp.getY( i ) < 0 ) sp.setY( i, sp.getY( i ) * 0.35 );
	shell.computeVertexNormals();
	parts.push( paint( shell, ( x, y, z ) => {

		if ( y < 0.01 ) return [ 0.62, 0.56, 0.34 ];                 // plastron jaunâtre
		// Écailles : sillons sombres et marbrures rayonnantes.
		const groove = Math.abs( Math.sin( x * 9 ) ) < 0.16 || Math.abs( Math.sin( z * 7 + 0.5 ) ) < 0.14;
		const mottle = 0.75 + 0.25 * Math.sin( x * 37 + z * 23 ) * Math.sin( z * 31 - x * 11 );
		const k = ( groove ? 0.45 : 1 ) * mottle;
		return [ 0.3 * k, 0.21 * k, 0.1 * k ];

	} ) );
	// Tête et cou.
	const head = new THREE.SphereGeometry( 0.1, 10, 8 );
	head.scale( 0.95, 0.8, 1.3 );
	head.translate( 0, 0.02, 0.6 );
	parts.push( paint( head, () => [ 0.36, 0.33, 0.24 ] ) );
	const neck = new THREE.CylinderGeometry( 0.07, 0.09, 0.16, 8 );
	neck.rotateX( Math.PI / 2 );
	neck.translate( 0, 0.01, 0.5 );
	parts.push( paint( neck, () => [ 0.4, 0.38, 0.3 ] ) );
	// Nageoires : palettes aplaties. flap = [côté, amplitude].
	for ( const side of [ - 1, 1 ] ) {

		const front = new THREE.SphereGeometry( 0.5, 12, 6 );
		front.scale( 0.62, 0.05, 0.17 );
		front.rotateY( side * 0.45 );
		front.translate( side * 0.55, - 0.02, 0.16 );
		parts.push( paint( front, ( x ) => ( Math.abs( x ) > 0.8 ? [ 0.5, 0.47, 0.38 ] : [ 0.38, 0.35, 0.27 ] ), [ side, 1 ] ) );
		const rear = new THREE.SphereGeometry( 0.5, 10, 5 );
		rear.scale( 0.28, 0.04, 0.14 );
		rear.rotateY( - side * 0.6 );
		rear.translate( side * 0.3, - 0.02, - 0.42 );
		parts.push( paint( rear, () => [ 0.38, 0.35, 0.27 ], [ side, 0.35 ] ) );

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
	m.name = 'Animal.' + kind;
	const flap = attribute( 'flap', 'vec2' );
	const p = positionLocal;
	if ( kind === 'turtle' ) {

		// Battement : les nageoires pivotent autour de l'épaule (|x| ≈ 0,3), en décalé avant/arrière.
		const lever = max( abs( p.x ).sub( 0.3 ), 0 );
		const front = smoothstep( 0.5, 0.9, flap.y );
		const a = sin( phase.add( front.oneMinus().mul( 1.6 ) ) ).mul( flap.y.mul( 0.7 ) ).mul( amp );
		m.positionNode = p.add( vec3( lever.mul( cos( a ).sub( 1 ) ).mul( flap.x ), lever.mul( sin( a ) ), lever.mul( sin( phase ).mul( 0.25 ).mul( front ) ).mul( amp ) ) );

	} else {

		// Ondulation latérale, plus ample vers la queue.
		const amount = smoothstep( 0.3, - 0.55, p.z ).mul( 0.1 ).add( 0.01 ).mul( amp );
		m.positionNode = p.add( vec3( sin( phase.add( p.z.mul( float( 6 ) ) ) ).mul( amount ), 0, 0 ) );

	}

	m.userData.phase = phase;
	m.userData.amp = amp;
	return m;

}
