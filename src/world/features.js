// Formes que la carte de hauteur ne peut pas faire : arches (on nage dessous) et surplombs
// le long du tombant. Maillages de roche bosselée (matériau du relief), avec leurs propres
// sphères de collision. Peu nombreux : construits au démarrage, masqués selon la distance.

import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSimplex2 } from './noise.js';
import { terrainMaterial } from './terrain.js';

const ROCK = [ 0.2, 0.18, 0.15 ], ALGAE = [ 0.17, 0.2, 0.11 ], CORALLINE = [ 0.36, 0.2, 0.24 ];

// Bosselage et couleurs (roche, gazon d'algues dessus, algues calcaires roses dessous).
function roughen( g, seed, amount ) {

	g.deleteAttribute( 'uv' );
	g.deleteAttribute( 'normal' );
	g = mergeVertices( g );
	const noise = createSimplex2( seed );
	const p = g.attributes.position;
	g.computeVertexNormals();
	const n = g.attributes.normal;
	const col = new Float32Array( p.count * 3 );
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), y = p.getY( i ), z = p.getZ( i );
		const d = ( noise( x * 0.45 + z * 0.3, y * 0.45 ) * 0.7 + noise( x * 1.3, z * 1.3 + y ) * 0.3 ) * amount;
		p.setXYZ( i, x + n.getX( i ) * d, y + n.getY( i ) * d, z + n.getZ( i ) * d );
		const up = n.getY( i );
		for ( let k = 0; k < 3; k ++ ) col[ i * 3 + k ] = ROCK[ k ] + ( ALGAE[ k ] - ROCK[ k ] ) * Math.max( 0, up ) + ( CORALLINE[ k ] - ROCK[ k ] ) * Math.max( 0, - up ) * 0.8;

	}

	g.setAttribute( 'color', new THREE.BufferAttribute( col, 3 ) );
	g.computeVertexNormals();
	g.computeBoundingSphere();
	return g;

}

/** Arche : demi-anneau rocheux dont les pieds s'enfoncent dans le fond. */
function arch( f, seed, colliders ) {

	const R = f.span / 2, r = f.thickness ?? 1.3;
	const pts = [];
	for ( let i = 0; i <= 24; i ++ ) {

		const a = - 0.25 + ( Math.PI + 0.5 ) * i / 24;
		pts.push( new THREE.Vector3( Math.cos( a ) * R, Math.sin( a ) * R * ( f.rise ?? 1 ), 0 ) );

	}

	const curve = new THREE.CatmullRomCurve3( pts );
	const g = roughen( new THREE.TubeGeometry( curve, 40, r, 9, false ), seed, r * 0.45 );
	const mesh = new THREE.Mesh( g, terrainMaterial() );
	mesh.position.set( f.x, f.y, f.z );
	mesh.rotation.y = THREE.MathUtils.degToRad( f.yaw ?? 0 );
	mesh.updateMatrixWorld();
	const v = new THREE.Vector3();
	for ( let i = 0; i <= 30; i ++ ) {

		curve.getPoint( i / 30, v ).applyMatrix4( mesh.matrixWorld );
		colliders.push( v.x, v.y, v.z, r * 0.9 );

	}

	return mesh;

}

/** Surplomb : dalle rocheuse qui sort de la paroi, vers le large (+z). */
function overhang( f, seed, colliders ) {

	const w = f.width ?? 9, t = f.thickness ?? 1.8, d = f.depthOut ?? 4.5;
	const box = new THREE.BoxGeometry( w, t, d + 2, 12, 3, 7 );
	// Dessous creusé, bord avant aminci et arrondi.
	const p = box.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), y = p.getY( i ), z = p.getZ( i );
		const front = ( z + ( d + 2 ) / 2 ) / ( d + 2 );           // 0 au fond, 1 au bord
		const thin = 1 - front * 0.45;
		const sag = - Math.cos( ( x / w ) * Math.PI ) * 0.3 * front;
		p.setXYZ( i, x * ( 1 - front * front * 0.15 ), y * thin + sag, z );

	}

	const g = roughen( box, seed, 0.5 );
	g.translate( 0, 0, ( d + 2 ) / 2 - 2 ); // 2 m enfoncés dans la paroi
	const mesh = new THREE.Mesh( g, terrainMaterial() );
	mesh.position.set( f.x, f.y, f.z );
	mesh.rotation.y = THREE.MathUtils.degToRad( f.yaw ?? 0 );
	mesh.updateMatrixWorld();
	const v = new THREE.Vector3();
	for ( let ix = 0; ix <= Math.round( w / 1.4 ); ix ++ ) for ( let iz = 0; iz <= Math.round( d / 1.4 ); iz ++ ) {

		v.set( - w / 2 + ix * 1.4, 0, iz * 1.4 ).applyMatrix4( mesh.matrixWorld );
		colliders.push( v.x, v.y, v.z, t * 0.6 );

	}

	return mesh;

}

const BUILD = { arch, overhang };

/**
 * Construit les formes du monde. Les positions sur la paroi (overhang) sont résolues sur le relief :
 * pour un x et une profondeur donnés, on cherche le z de la paroi par dichotomie.
 */
export function createFeatures( list, hf, seed ) {

	const group = new THREE.Group();
	group.name = 'features';
	const colliders = [];
	const items = [];
	list.forEach( ( f0, k ) => {

		const f = { ...f0 };
		if ( f.onWall ) {

			const yT = - f.depth;
			const zWall = - hf.wallDistance( f.x, 0 );
			let lo = zWall - 10, hi = zWall + 16;
			for ( let it = 0; it < 24; it ++ ) {

				const mid = ( lo + hi ) / 2;
				if ( hf.height( f.x, mid ) > yT ) lo = mid; else hi = mid;

			}

			f.z = ( lo + hi ) / 2 - 0.5;
			f.y = yT;

		} else f.y = hf.height( f.x, f.z ) - ( f.sink ?? 0.8 );

		const mesh = BUILD[ f.type ]( f, seed + k * 101, colliders );
		mesh.name = 'feature.' + f.type;
		group.add( mesh );
		items.push( { mesh, x: f.x, z: f.z } );

	} );

	const data = new Float32Array( colliders );
	return {
		group,
		colliders: data,
		update( camPos, view ) {

			for ( let i = 0; i < items.length; i ++ ) {

				const it = items[ i ];
				it.mesh.visible = Math.hypot( it.x - camPos.x, it.z - camPos.z ) < view + 12;

			}

		}
	};

}
