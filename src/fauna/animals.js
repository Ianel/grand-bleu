// Animaux remarquables : un maillage par individu (peu nombreux), comportement dans animalBrain.js.
// Au-delà de 150 m, simulation simplifiée (une fois par seconde) ; masqués hors de vue.

import * as THREE from 'three/webgpu';
import { createAnimal, stepAnimal } from './animalBrain.js';
import { turtleGeometry, animalFishGeometry, animalMaterial } from './animalModels.js';

const FAR = 150;
const FLAP = { turtle: 1.4, napoleon: 2.2, shark: 2.6 }; // fréquence de nage (rad/s) au repos

export function createAnimals( world, hf, { freeze = false } = {} ) {

	const group = new THREE.Group();
	group.name = 'animals';
	const geometries = {};
	const geometryOf = ( spec ) => {

		if ( ! geometries[ spec.kind ] ) geometries[ spec.kind ] = spec.kind === 'turtle' ? turtleGeometry() : animalFishGeometry( spec.colors, spec.shape );
		return geometries[ spec.kind ];

	};

	const env = {
		height: hf.height,
		wallZ: ( x ) => - hf.wallDistance( x, 0 ),
		bounds: world.bounds.halfSize,
		player: { x: 0, y: 0, z: 0, speed: 0, lamp: 0, noise: 0 }
	};
	const pois = new Map( ( world.pois || [] ).map( ( p ) => [ p.id, p ] ) );
	const list = [];
	( world.animals || [] ).forEach( ( spec, s ) => {

		const poi = pois.get( spec.poi ) || { x: 0, z: 0 };
		for ( let i = 0; i < ( spec.count || 1 ); i ++ ) {

			const brain = createAnimal( spec.kind, { x: poi.x, z: poi.z, radius: spec.radius }, world.seed + s * 131 + i * 17, hf.height );
			const mesh = new THREE.Mesh( geometryOf( spec ), animalMaterial( spec.kind ) );
			mesh.name = 'animal.' + spec.kind;
			mesh.scale.setScalar( spec.length * ( 0.9 + 0.2 * brain.rng() ) );
			mesh.rotation.order = 'YXZ';
			group.add( mesh );
			list.push( { brain, mesh, yaw: 0, pitch: 0, acc: 0, kind: spec.kind, species: spec.species, length: spec.length } );

		}

	} );

	// Mode figé (captures) : quelques secondes de simulation pour des poses naturelles.
	if ( freeze ) for ( const a of list ) for ( let i = 0; i < 90; i ++ ) stepAnimal( a.brain, 1 / 15, env );

	function place( a, dt ) {

		const b = a.brain;
		if ( b.speed > 0.03 ) {

			const yaw = Math.atan2( b.vx, b.vz );
			const pitch = - Math.asin( Math.max( - 0.45, Math.min( 0.45, b.vy / b.speed ) ) );
			let dyaw = yaw - a.yaw;
			dyaw -= Math.round( dyaw / ( Math.PI * 2 ) ) * Math.PI * 2;
			const k = Math.min( 1, dt * 3 );
			a.yaw += dyaw * k; a.pitch += ( pitch - a.pitch ) * k;

		}

		a.mesh.position.set( b.x, b.y, b.z );
		a.mesh.rotation.set( a.pitch, a.yaw, 0 );
		const u = a.mesh.material.userData;
		u.phase.value += dt * FLAP[ a.kind ] * ( 0.4 + b.speed * 1.5 );
		u.amp.value += ( ( b.state === 'rest' ? 0.15 : 1 ) - u.amp.value ) * Math.min( 1, dt );

	}

	list.forEach( ( a ) => place( a, 10 ) ); // orientation initiale immédiate

	return {
		group,
		list,
		update( dt, player, view ) {

			Object.assign( env.player, player );
			for ( let i = 0; i < list.length; i ++ ) {

				const a = list[ i ], b = a.brain;
				const far = Math.hypot( b.x - player.x, b.z - player.z );
				if ( dt > 0 ) {

					if ( far < FAR ) stepAnimal( b, dt, env );
					else if ( ( a.acc += dt ) > 1 ) { stepAnimal( b, a.acc, env ); a.acc = 0; }

				}

				a.mesh.visible = far < view + 8;
				if ( a.mesh.visible ) place( a, dt );

			}

		}
	};

}
