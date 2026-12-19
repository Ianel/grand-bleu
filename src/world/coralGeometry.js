// Géométries procédurales de coraux, éponges, gorgones et roches (provisoires, remplaçables
// par des modèles via assets/manifest.json en phase 2). Couleur par sommet = nuance (pointes
// plus claires) ; la couleur de l'espèce vient de la couleur d'instance.
// Toutes les géométries ont leur base en y = 0 et une hauteur d'environ 1 (mise à l'échelle par instance).
// low = true : version allégée pour la distance (même silhouette, 2 à 4 fois moins de triangles).

import * as THREE from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';
import { createSimplex2 } from './noise.js';

const UP = new THREE.Vector3( 0, 1, 0 );

function shade( geometry, fn ) {

	const p = geometry.attributes.position;
	const c = new Float32Array( p.count * 3 );
	for ( let i = 0; i < p.count; i ++ ) {

		const v = fn( p.getX( i ), p.getY( i ), p.getZ( i ) );
		c[ i * 3 ] = v; c[ i * 3 + 1 ] = v; c[ i * 3 + 2 ] = v;

	}

	geometry.setAttribute( 'color', new THREE.BufferAttribute( c, 3 ) );
	return geometry;

}

function clean( g ) {

	// Uniformise les attributs pour pouvoir fusionner (position, normal, color).
	for ( const k of Object.keys( g.attributes ) ) if ( ! [ 'position', 'normal', 'color' ].includes( k ) ) g.deleteAttribute( k );
	return g.index ? g.toNonIndexed() : g;

}

// Segment de cylindre entre deux points.
function segment( a, b, r0, r1, radial ) {

	const dir = new THREE.Vector3().subVectors( b, a );
	const len = dir.length();
	const g = new THREE.CylinderGeometry( r1, r0, len, radial, 1, true );
	g.translate( 0, len / 2, 0 );
	g.applyQuaternion( new THREE.Quaternion().setFromUnitVectors( UP, dir.normalize() ) );
	g.translate( a.x, a.y, a.z );
	return g;

}

/** Corail branchu (type acropore corne-de-cerf). */
export function branchingCoral( seed, low = false ) {

	const rng = createRng( seed );
	const parts = [];
	function grow( start, dir, len, r, level ) {

		const end = start.clone().addScaledVector( dir, len );
		parts.push( segment( start, end, r, r * 0.75, 3 ) );
		if ( level === 0 ) return;
		const kids = 2;
		for ( let k = 0; k < kids; k ++ ) {

			const d = dir.clone();
			d.x += ( rng() - 0.5 ) * 0.9; d.z += ( rng() - 0.5 ) * 0.9; d.y += 0.25;
			d.normalize();
			grow( end, d, len * ( 0.7 + rng() * 0.2 ), r * 0.72, level - 1 );

		}

	}

	const stems = 8;
	for ( let s = 0; s < stems; s ++ ) {

		const a = ( s / stems ) * Math.PI * 2 + rng();
		const d = new THREE.Vector3( Math.cos( a ) * 0.6, 1, Math.sin( a ) * 0.6 ).normalize();
		const len = ( 0.26 + rng() * 0.12 ) * ( low ? 1.5 : 1 );
		grow( new THREE.Vector3( ( rng() - 0.5 ) * 0.15, 0, ( rng() - 0.5 ) * 0.15 ), d, len, low ? 0.034 : 0.028, low ? 1 : 2 );

	}

	const g = mergeGeometries( parts.map( clean ) );
	return shade( g, ( x, y ) => 0.55 + Math.min( 1, y ) * 0.6 );

}

/** Corail tabulaire (acropore en table) : pied court et large plateau irrégulier. */
export function tableCoral( seed, low = false ) {

	const rng = createRng( seed );
	const noise = createSimplex2( seed );
	const profile = [ [ 0.1, 0 ], [ 0.08, 0.25 ], [ 0.16, 0.33 ], [ 0.55, 0.37 ], [ 0.95, 0.41 ], [ 1.0, 0.44 ], [ 0.92, 0.47 ], [ 0.5, 0.45 ], [ 0.05, 0.46 ] ]
		.map( ( [ x, y ] ) => new THREE.Vector2( x, y ) );
	const g = new THREE.LatheGeometry( profile, low ? 7 : 14 );
	const p = g.attributes.position;
	const tilt = ( rng() - 0.5 ) * 0.15;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), z = p.getZ( i ), y = p.getY( i );
		const r = Math.hypot( x, z );
		const k = 1 + noise( x * 2.2, z * 2.2 ) * 0.22 * r;
		p.setXYZ( i, x * k, y + x * tilt + noise( x * 4, z * 4 ) * 0.03 * r, z * k );

	}

	g.computeVertexNormals();
	return shade( clean( g ), ( x, y, z ) => 0.6 + Math.hypot( x, z ) * 0.4 );

}

/** Corail massif (porites, corail cerveau) : dôme bosselé. */
export function massiveCoral( seed, low = false ) {

	const noise = createSimplex2( seed );
	let g = new THREE.IcosahedronGeometry( 1, low ? 1 : 2 );
	g.deleteAttribute( 'normal' ); g.deleteAttribute( 'uv' );
	g = mergeVertices( g );
	const p = g.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		let x = p.getX( i ), y = p.getY( i ), z = p.getZ( i );
		const k = 1 + noise( x * 1.6 + 3, z * 1.6 + y ) * 0.18;
		x *= k; z *= k;
		y = Math.max( y, - 0.25 ) * 0.62 * k + 0.15;
		p.setXYZ( i, x * 0.5, y * 0.7, z * 0.5 );

	}

	g.computeVertexNormals();
	return shade( clean( g ), ( x, y ) => 0.65 + y * 0.5 );

}

/** Gorgone éventail : réseau de branches dans un plan (rubans fins, à afficher double face). */
export function seaFan( seed, low = false ) {

	const rng = createRng( seed );
	const parts = [];
	function ribbon( a, b, w ) {

		const g = new THREE.PlaneGeometry( 1, 1 );
		const d = new THREE.Vector3().subVectors( b, a );
		const len = d.length();
		g.scale( w, len, 1 );
		g.translate( 0, len / 2, 0 );
		g.rotateZ( - Math.atan2( d.x, d.y ) );
		g.translate( a.x, a.y, 0 );
		parts.push( g );

	}

	function grow( start, angle, len, w, level ) {

		const end = new THREE.Vector3( start.x + Math.sin( angle ) * len, start.y + Math.cos( angle ) * len, 0 );
		ribbon( start, end, w );
		if ( level === 0 ) return;
		grow( end, angle - 0.3 - rng() * 0.25, len * 0.8, w * 0.82, level - 1 );
		grow( end, angle + 0.3 + rng() * 0.25, len * 0.8, w * 0.82, level - 1 );

	}

	if ( low ) grow( new THREE.Vector3( 0, 0, 0 ), ( rng() - 0.5 ) * 0.2, 0.36, 0.05, 4 );
	else grow( new THREE.Vector3( 0, 0, 0 ), ( rng() - 0.5 ) * 0.2, 0.2, 0.035, 6 );
	const g = mergeGeometries( parts.map( clean ) );
	g.computeVertexNormals();
	return shade( g, ( x, y ) => 0.75 + y * 0.3 );

}

/** Éponge en tonneau. */
export function barrelSponge( seed, low = false ) {

	const noise = createSimplex2( seed );
	const profile = [ [ 0.05, 0.02 ], [ 0.3, 0 ], [ 0.42, 0.3 ], [ 0.46, 0.7 ], [ 0.44, 0.95 ], [ 0.37, 0.97 ], [ 0.34, 0.8 ], [ 0.3, 0.35 ], [ 0.05, 0.3 ] ]
		.map( ( [ x, y ] ) => new THREE.Vector2( x, y ) );
	const g = new THREE.LatheGeometry( profile, low ? 6 : 12 );
	const p = g.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), y = p.getY( i ), z = p.getZ( i );
		const a = Math.atan2( z, x );
		const k = 1 + Math.sin( a * 7 ) * 0.04 + noise( x * 3, y * 3 + z ) * 0.06;
		p.setXYZ( i, x * k, y, z * k );

	}

	g.computeVertexNormals();
	return shade( clean( g ), ( x, y ) => 0.7 + y * 0.3 );

}

/** Rocher / bloc de corail mort. */
export function rock( seed ) {

	const noise = createSimplex2( seed );
	let g = new THREE.IcosahedronGeometry( 1, 1 );
	g.deleteAttribute( 'normal' ); g.deleteAttribute( 'uv' );
	g = mergeVertices( g );
	const p = g.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), y = p.getY( i ), z = p.getZ( i );
		const k = 1 + noise( x * 1.3 + seed, z * 1.3 + y ) * 0.3;
		p.setXYZ( i, x * k * 0.6, ( Math.max( y, - 0.3 ) * 0.45 + 0.13 ) * k, z * k * 0.5 );

	}

	g.computeVertexNormals();
	return shade( clean( g ), () => 1 );

}

export const BUILDERS = {
	branching: branchingCoral, table: tableCoral, massive: massiveCoral, fan: seaFan, sponge: barrelSponge, rock
};
