// Formes que la carte de hauteur ne peut pas faire : arches (on nage dessous), surplombs
// le long du tombant, épaves, tunnels de lave (lavaTube.js). Maillages de roche bosselée (matériau du relief), avec leurs propres
// sphères de collision. Peu nombreux : construits au démarrage, masqués selon la distance.

import * as THREE from 'three/webgpu';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSimplex2 } from './noise.js';
import { terrainMaterial } from './terrain.js';
import { tubeSponge } from './floraGeometry.js';
import { seaFan } from './coralGeometry.js';
import { createRng } from '../core/rng.js';
import { lavaTube } from './lavaTube.js';

// Colons de l'épave : éponges-tubes et gorgones, couleurs vives (multipliées par leur nuance).
const GROWTH = [ [ 0.5, 0.2, 0.62 ], [ 0.78, 0.62, 0.15 ], [ 0.62, 0.25, 0.12 ], [ 0.45, 0.15, 0.5 ] ];

/** Copie colorée d'une géométrie de flore, orientée (axe y vers up) et placée en p. */
function grow( g0, color, p, up, scale, yaw ) {

	const g = g0.clone();
	g.scale( scale, scale, scale );
	g.rotateY( yaw );
	g.applyQuaternion( new THREE.Quaternion().setFromUnitVectors( new THREE.Vector3( 0, 1, 0 ), up ) );
	g.translate( p.x, p.y, p.z );
	const c = g.attributes.color;
	for ( let i = 0; i < c.count; i ++ ) c.setXYZ( i, c.getX( i ) * color[ 0 ], c.getY( i ) * color[ 1 ], c.getZ( i ) * color[ 2 ] );
	if ( g.index ) return g.toNonIndexed();
	return g;

}

const ROCK = [ 0.2, 0.18, 0.15 ], ALGAE = [ 0.17, 0.2, 0.11 ], CORALLINE = [ 0.36, 0.2, 0.24 ];
const RUST = [ 0.26, 0.14, 0.08 ];

// Bosselage et couleurs (roche, gazon d'algues dessus, algues calcaires roses dessous).
function roughen( g, seed, amount, base ) {

	base = base || ROCK;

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
		for ( let k = 0; k < 3; k ++ ) col[ i * 3 + k ] = base[ k ] + ( ALGAE[ k ] - base[ k ] ) * Math.max( 0, up ) + ( CORALLINE[ k ] - base[ k ] ) * Math.max( 0, - up ) * 0.8;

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
	const g = roughen( new THREE.TubeGeometry( curve, 40, r, 9, false ), seed, r * 0.45, f.color );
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

	const g = roughen( box, seed, 0.5, f.color );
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

/**
 * Épave : coque de cargo couchée sur le sable, gîtée (list, degrés), proue vers +z avant le cap
 * (yaw). Rouille couverte d'algues dessus et d'algues calcaires dessous. length, beam : m.
 */
function wreck( f, seed, colliders ) {

	const L = f.length ?? 30, B = f.beam ?? 7, H = f.height ?? 4.5;
	const hull = new THREE.BoxGeometry( B, H, L, 6, 5, 30 );
	hull.translate( 0, - H / 2, 0 );
	const width = ( t ) => t > 0.5 ? Math.max( 0.04, 1 - Math.pow( ( t - 0.5 ) / 0.5, 1.5 ) ) : t < - 0.86 ? 0.9 : 1;
	const p = hull.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), y = p.getY( i ), z = p.getZ( i );
		const t = z / ( L / 2 ), yy = ( y + H ) / H; // 0 à la quille, 1 au pont
		const keel = 0.4 + 0.6 * Math.sqrt( yy );
		// Tonture : le pont se relève vers la proue et la poupe.
		p.setXYZ( i, x * width( t ) * keel, y + 0.7 * t * t * yy + ( t > 0.5 ? ( t - 0.5 ) * 1.2 * yy : 0 ), z );

	}

	const parts = [ hull ];
	// Château à l'arrière, cheminée, écoutilles, mât cassé.
	const house = new THREE.BoxGeometry( B * 0.7, 2.6, L * 0.17, 3, 2, 3 );
	house.translate( 0, 1.3, - L * 0.31 );
	const deck2 = new THREE.BoxGeometry( B * 0.55, 1.6, L * 0.11, 2, 1, 2 );
	deck2.translate( 0, 3.4, - L * 0.33 );
	const funnel = new THREE.CylinderGeometry( 0.5, 0.6, 2.2, 10, 1 );
	funnel.translate( 0, 4.8, - L * 0.38 );
	parts.push( house, deck2, funnel );
	for ( const zt of [ 0.05, 0.3 ] ) {

		const hatch = new THREE.BoxGeometry( B * 0.45, 0.6, L * 0.1, 2, 1, 2 );
		hatch.translate( 0, 0.4, L * zt - L * 0.05 );
		parts.push( hatch );

	}

	const mast = new THREE.CylinderGeometry( 0.12, 0.18, 6, 6, 3 );
	mast.translate( 0, 3, 0 );
	mast.rotateZ( 0.5 );
	mast.translate( 0, 0.2, L * 0.18 );
	parts.push( mast );
	const g0 = roughen( mergeGeometries( parts.map( ( q ) => q.toNonIndexed() ) ), seed, 0.12, RUST );
	// Colonisation : éponges et gorgones sur le pont et le haut des flancs.
	const rng = createRng( seed + 5 );
	const tube = tubeSponge( seed, true ), fan = seaFan( seed, true );
	const growth = [ g0.index ? g0.toNonIndexed() : g0 ];
	const P = new THREE.Vector3(), N = new THREE.Vector3();
	for ( let i = 0; i < ( f.growth ?? 50 ); i ++ ) {

		const t = ( rng() * 1.6 - 0.8 ), z = t * L / 2;
		const onDeck = rng() < 0.5;
		const side = rng() < 0.5 ? - 1 : 1;
		const w = ( B / 2 ) * width( t ) * 0.95;
		if ( onDeck ) { P.set( ( rng() - 0.5 ) * w * 1.6, 0.7 * t * t, z ); N.set( 0, 1, 0 ); }
		else { P.set( side * w, - 0.5 - rng() * 1.8, z ); N.set( side, 0.25, 0 ).normalize(); }
		const isFan = rng() < 0.35;
		growth.push( grow( isFan ? fan : tube, GROWTH[ Math.floor( rng() * GROWTH.length ) ], P, N, isFan ? 1 + rng() * 0.9 : 0.9 + rng() * 0.9, rng() * 6.28 ) );

	}

	// Normales gardées (coque lissée) ; les autres attributs sont retirés pour la fusion.
	for ( const q of growth ) for ( const name of Object.keys( q.attributes ) ) if ( ! [ 'position', 'normal', 'color' ].includes( name ) ) q.deleteAttribute( name );
	const g = mergeGeometries( growth );
	g.computeBoundingSphere();
	const mesh = new THREE.Mesh( g, terrainMaterial() );
	// f.y : niveau de la quille (fond moins l'enfoncement) ; le pont est H plus haut.
	mesh.position.set( f.x, f.y + H, f.z );
	mesh.rotation.order = 'YXZ';
	mesh.rotation.set( 0, THREE.MathUtils.degToRad( f.yaw ?? 0 ), THREE.MathUtils.degToRad( f.list ?? 0 ) );
	mesh.updateMatrixWorld();
	// Collision : deux rangées de sphères sous le pont (coque), puis le château.
	const v = new THREE.Vector3(), r = H / 2;
	for ( let z = - L / 2 + r; z <= L / 2 - r * 0.5; z += r * 0.8 ) {

		const half = Math.max( r, ( B / 2 ) * width( z / ( L / 2 ) ) * 0.95 );
		for ( const side of [ - 1, 1 ] ) {

			v.set( side * ( half - r ), - r, z ).applyMatrix4( mesh.matrixWorld );
			colliders.push( v.x, v.y, v.z, r );

		}

	}

	for ( let z = - L * 0.39; z <= - L * 0.23; z += 1.3 ) for ( const x of [ - B * 0.2, B * 0.2 ] ) {

		v.set( x, 1.4, z ).applyMatrix4( mesh.matrixWorld );
		colliders.push( v.x, v.y, v.z, 1.4 );

	}

	return mesh;

}

const BUILD = { arch, overhang, wreck, tunnel: ( f, seed, colliders, hf ) => lavaTube( f, seed, colliders, hf, roughen ) };

/**
 * Construit les formes du monde. Les positions sur la paroi (overhang) sont résolues sur le relief :
 * pour un x et une profondeur donnés, on cherche le z de la paroi par dichotomie.
 */
export function createFeatures( list, hf, seed ) {

	const group = new THREE.Group();
	group.name = 'features';
	const colliders = [];
	const solids = []; // formes pleines jusqu'au fond (épaves) : les animaux passent par-dessus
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

		} else if ( f.points ) { f.x = f.points[ 0 ][ 0 ]; f.z = f.points[ 0 ][ 1 ]; }
		else f.y = hf.height( f.x, f.z ) - ( f.sink ?? 0.8 );

		const first = colliders.length;
		const mesh = BUILD[ f.type ]( f, seed + k * 101, colliders, hf );
		if ( f.type === 'wreck' ) solids.push( ...colliders.slice( first ) );
		mesh.name = 'feature.' + f.type;
		group.add( mesh );
		const reach = f.points ? Math.max( ...f.points.map( ( q ) => Math.hypot( q[ 0 ] - f.x, q[ 1 ] - f.z ) ) ) : 0;
		items.push( { mesh, x: f.x, z: f.z, reach } );

	} );

	const data = new Float32Array( colliders );
	return {
		group,
		colliders: data,
		solids: new Float32Array( solids ),
		update( camPos, view ) {

			for ( let i = 0; i < items.length; i ++ ) {

				const it = items[ i ];
				it.mesh.visible = Math.hypot( it.x - camPos.x, it.z - camPos.z ) < view + 12 + it.reach;

			}

		}
	};

}
