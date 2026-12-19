// Animaux remarquables : un maillage par individu (peu nombreux), comportement dans animalBrain.js.
// Au-delà de 150 m, simulation simplifiée (une fois par seconde) ; masqués hors de vue.

import * as THREE from 'three/webgpu';
import { createAnimal, stepAnimal } from './animalBrain.js';
import { turtleGeometry, rayGeometry, animalFishGeometry, animalMaterial } from './animalModels.js';
import { dolphinGeometry, sealGeometry } from './mammalModels.js';

const FAR = 150;
// Fréquence de nage (rad/s) au repos, par modèle ; un monde peut la donner (spec.flap).
const FLAP = { turtle: 1.4, ray: 1.6, fish: 2.4, dolphin: 3, seal: 1.6 };
const MODELS = {
	turtle: ( s ) => turtleGeometry( s.colors ),
	ray: ( s ) => rayGeometry( s.colors, s.shape ),
	dolphin: ( s ) => dolphinGeometry( s.colors ),
	seal: ( s ) => sealGeometry( s.colors ),
	fish: ( s ) => animalFishGeometry( s.colors, s.shape )
};
// Modèle : celui demandé par le monde, sinon tortue pour l'archétype tortue, sinon poisson.
const modelOf = ( spec ) => spec.model || ( spec.kind === 'turtle' ? 'turtle' : 'fish' );

/**
 * Hauteur du « sol » pour les animaux : relief, ou dessus des formes (épave, arche, surplomb),
 * décrites par leurs sphères de collision [x, y, z, r] × n. Calculé une fois : grille de 2 m
 * autour de chaque forme, des sommets de sphères (pas de boucle sur les sphères à chaque appel).
 */
function solidHeight( hf, solids ) {

	if ( ! solids || solids.length === 0 ) return hf.height;
	const CELL = 2, cells = new Map();
	for ( let i = 0; i < solids.length; i += 4 ) {

		const x = solids[ i ], y = solids[ i + 1 ], z = solids[ i + 2 ], r = solids[ i + 3 ];
		for ( let gx = Math.floor( ( x - r ) / CELL ); gx <= Math.floor( ( x + r ) / CELL ); gx ++ ) for ( let gz = Math.floor( ( z - r ) / CELL ); gz <= Math.floor( ( z + r ) / CELL ); gz ++ ) {

			const d = Math.hypot( ( gx + 0.5 ) * CELL - x, ( gz + 0.5 ) * CELL - z );
			if ( d > r + CELL * 0.7 ) continue;
			const top = y + Math.sqrt( Math.max( 0, r * r - Math.min( d, r ) ** 2 ) ) + 0.3;
			const k = gx * 100003 + gz;
			if ( ! cells.has( k ) || cells.get( k ) < top ) cells.set( k, top );

		}

	}

	return ( x, z ) => {

		const top = cells.get( Math.floor( x / CELL ) * 100003 + Math.floor( z / CELL ) );
		const h = hf.height( x, z );
		return top !== undefined && top > h ? top : h;

	};

}

export function createAnimals( world, hf, { freeze = false, solids = null, lights = [], night = false } = {} ) {

	const group = new THREE.Group();
	group.name = 'animals';
	const geometries = {};
	const geometryOf = ( spec ) => {

		// Une géométrie par espèce (couleurs et proportions propres), partagée par ses individus.
		const key = spec.species || spec.kind, model = modelOf( spec );
		if ( ! geometries[ key ] ) geometries[ key ] = MODELS[ model ]( spec );
		return geometries[ key ];

	};

	const env = {
		height: solidHeight( hf, solids ),
		wallZ: ( x ) => - hf.wallDistance( x, 0 ),
		bounds: world.bounds.halfSize,
		player: { x: 0, y: 0, z: 0, speed: 0, lamp: 0, noise: 0 },
		night,
		lights
	};
	const pois = new Map( ( world.pois || [] ).map( ( p ) => [ p.id, p ] ) );
	const list = [];
	( world.animals || [] ).forEach( ( spec, s ) => {

		const poi = pois.get( spec.poi ) || { x: 0, z: 0 };
		for ( let i = 0; i < ( spec.count || 1 ); i ++ ) {

			const brain = createAnimal( spec.kind, { x: poi.x, z: poi.z, radius: spec.radius }, world.seed + s * 131 + i * 17, env.height, spec.tune );
			if ( spec.pod && i > 0 ) {

				// Groupe : les suivants nagent en formation lâche derrière le premier.
				brain.leader = list[ list.length - i ].brain;
				brain.offset = [ ( i % 2 ? 1 : - 1 ) * ( 0.8 + i * 0.5 ), ( brain.rng() - 0.5 ) * 1.5, - 1 - i * 0.9 ];
				brain.x = brain.leader.x + brain.offset[ 0 ]; brain.z = brain.leader.z + brain.offset[ 2 ]; brain.y = brain.leader.y;

			}

			const mesh = new THREE.Mesh( geometryOf( spec ), animalMaterial( modelOf( spec ) ) );
			mesh.name = 'animal.' + spec.kind;
			mesh.scale.setScalar( spec.length * ( 0.9 + 0.2 * brain.rng() ) );
			mesh.rotation.order = 'YXZ';
			group.add( mesh );
			list.push( { brain, mesh, yaw: 0, pitch: 0, acc: 0, kind: spec.kind, flap: spec.flap ?? FLAP[ modelOf( spec ) ], species: spec.species, length: spec.length } );

		}

	} );

	// Mode figé (captures) : quelques secondes de simulation pour des poses naturelles.
	// La nuit, les mantas ont besoin de plus de temps pour rejoindre les lumières.
	if ( freeze ) for ( const a of list ) for ( let i = 0; i < ( night ? 600 : 90 ); i ++ ) stepAnimal( a.brain, 1 / 15, env );

	function place( a, dt ) {

		const b = a.brain;
		if ( b.looping ) {

			// Boucle verticale : cap fixe, tangage complet (sur le dos en haut de la boucle).
			const yaw = Math.atan2( b.loopDir[ 0 ], b.loopDir[ 1 ] );
			const pitch = - Math.atan2( b.vy, b.vx * b.loopDir[ 0 ] + b.vz * b.loopDir[ 1 ] );
			const k = Math.min( 1, dt * 4 );
			let dyaw = yaw - a.yaw, dp = pitch - a.pitch;
			dyaw -= Math.round( dyaw / ( Math.PI * 2 ) ) * Math.PI * 2;
			dp -= Math.round( dp / ( Math.PI * 2 ) ) * Math.PI * 2;
			a.yaw += dyaw * k; a.pitch += dp * k;

		} else if ( b.speed > 0.03 ) {

			const yaw = Math.atan2( b.vx, b.vz );
			const pitch = - Math.asin( Math.max( - 0.45, Math.min( 0.45, b.vy / b.speed ) ) );
			let dyaw = yaw - a.yaw;
			dyaw -= Math.round( dyaw / ( Math.PI * 2 ) ) * Math.PI * 2;
			const k = Math.min( 1, dt * 3 );
			let dp = pitch - a.pitch;
			dp -= Math.round( dp / ( Math.PI * 2 ) ) * Math.PI * 2; // sortie de boucle : par le plus court
			a.yaw += dyaw * k; a.pitch += dp * k;

		}

		a.mesh.position.set( b.x, b.y, b.z );
		a.mesh.rotation.set( a.pitch, a.yaw, 0 );
		const u = a.mesh.material.userData;
		u.phase.value += dt * a.flap * ( 0.4 + b.speed * 1.5 );
		u.amp.value += ( ( b.state === 'rest' ? 0.15 : 1 ) - u.amp.value ) * Math.min( 1, dt );

	}

	list.forEach( ( a ) => place( a, 10 ) ); // orientation initiale immédiate

	return {
		group,
		list,
		/** Nuit : les animaux qui se nourrissent à la lumière (feeder) rejoignent les lumières. */
		setNight( on ) { env.night = on; },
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
