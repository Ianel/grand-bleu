// Flore sur le fil principal : matériaux et géométries partagés, maillages instanciés d'une zone
// à partir des données du placement (worker). Une seule variante de forme par type et par zone
// (elle alterne d'une zone à l'autre) : un appel de dessin par type et par zone.

import * as THREE from 'three/webgpu';
import { Fn, positionLocal, positionGeometry, clamp, smoothstep, vec3 } from 'three/tsl';
import { BUILDERS as CORAL_BUILDERS } from './coralGeometry.js';
import { FLORA_BUILDERS } from './floraGeometry.js';
import { TYPES, keepInstance } from './floraTypes.js';
import { swayOffset } from '../ocean/currents.js';
import { playerPosition } from '../fauna/residents.js';

const BUILDERS = { ...CORAL_BUILDERS, ...FLORA_BUILDERS };
export const VARIANTS = 2;

const materials = new Map();
const geometries = new Map();

function material( type ) {

	if ( materials.has( type ) ) return materials.get( type );
	const T = TYPES[ type ];
	const m = new THREE.MeshStandardNodeMaterial( { roughness: 0.88, metalness: 0, vertexColors: true } );
	m.name = 'Flora.' + type;
	if ( T.double ) m.side = THREE.DoubleSide;
	if ( T.sway > 0 ) {

		// Après instanciation, positionLocal est en coordonnées du monde (maillage à l'origine).
		m.positionNode = Fn( () => {

			const flex = clamp( positionGeometry.y, 0, 1.2 ).pow( 2 ).mul( T.sway );
			return positionLocal.add( swayOffset( positionLocal, flex ) );

		} )();

	}

	if ( type === 'clam' ) {

		// Bénitier : le manteau se rétracte entre les valves quand le plongeur s'approche à moins de 2 m.
		m.positionNode = Fn( () => {

			const near = smoothstep( 2.2, 1.1, positionLocal.distance( playerPosition ) );
			const mantle = smoothstep( 0.3, 0.4, positionGeometry.y );
			return positionLocal.sub( vec3( 0, near.mul( mantle ).mul( 0.14 ), 0 ) );

		} )();

	}

	materials.set( type, m );
	return m;

}

/** Géométrie partagée d'un type (provisoire procédurale ; remplaçable via le manifeste d'assets). */
export function floraGeometry( type, variant, seed, low = false ) {

	const key = type + variant + ( low ? 'L' : '' );
	if ( ! geometries.has( key ) ) {

		const g = BUILDERS[ type ]( seed + type.length * 13 + variant * 7, low );
		g.computeBoundingSphere();
		geometries.set( key, g );

	}

	return geometries.get( key );

}

/** Remplace la géométrie d'un type (modèle chargé) : les zones construites ensuite l'utiliseront. */
export function setFloraGeometry( type, geometry ) {

	for ( let v = 0; v < VARIANTS; v ++ ) { geometries.set( type + v, geometry ); geometries.set( type + v + 'L', geometry ); }

}

/** Un exemplaire de chaque type (pour compiler tous les shaders avant de jouer). */
export function floraWarmupMeshes( seed ) {

	return Object.keys( TYPES ).map( ( type ) => {

		const mesh = new THREE.InstancedMesh( floraGeometry( type, 0, seed ), material( type ), 1 );
		mesh.instanceColor = new THREE.InstancedBufferAttribute( new Float32Array( 3 ).fill( 1 ), 3 );
		mesh.frustumCulled = false;
		return mesh;

	} );

}

/**
 * Maillage instancié d'un type pour un carré [x0, x0 + size] × [z0, z0 + size] d'une zone.
 * @param {{matrices:Float32Array, colors:Float32Array, count:number}} data
 */
export function buildFloraMesh( type, data, { variant, density, seed, x0, z0, size } ) {

	const inside = ( i ) => {

		const x = data.matrices[ i * 16 + 12 ], z = data.matrices[ i * 16 + 14 ];
		return x >= x0 && x < x0 + size && z >= z0 && z < z0 + size && keepInstance( i, density );

	};

	let n = 0;
	for ( let i = 0; i < data.count; i ++ ) if ( inside( i ) ) n ++;
	if ( n === 0 ) return null;
	const mesh = new THREE.InstancedMesh( floraGeometry( type, variant, seed ), material( type ), n );
	mesh.name = 'flora.' + type;
	const m = mesh.instanceMatrix.array;
	const c = new Float32Array( n * 3 );
	let k = 0;
	for ( let i = 0; i < data.count; i ++ ) {

		if ( ! inside( i ) ) continue;
		m.set( data.matrices.subarray( i * 16, i * 16 + 16 ), k * 16 );
		c[ k * 3 ] = data.colors[ i * 3 ]; c[ k * 3 + 1 ] = data.colors[ i * 3 + 1 ]; c[ k * 3 + 2 ] = data.colors[ i * 3 + 2 ];
		k ++;

	}

	mesh.instanceColor = new THREE.InstancedBufferAttribute( c, 3 );
	mesh.computeBoundingSphere();
	mesh.userData.rect = { x0, z0, size };
	// Deux géométries : complète de près, allégée de loin (échangées par le gestionnaire de zones).
	mesh.userData.full = mesh.geometry;
	mesh.userData.low = floraGeometry( type, variant, seed, true );
	return mesh;

}
