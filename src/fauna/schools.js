// Bancs de poissons : simulation dans un worker (boids), rendu en instances.
// L'ondulation de nage est calculée dans le vertex shader, dans le repère du poisson,
// avant l'instanciation (surcharge de setupPosition, ordre vérifié dans r187).

import * as THREE from 'three/webgpu';
import { positionLocal, instanceIndex, hash, sin, smoothstep, vec3, float } from 'three/tsl';
import { gameTime } from '../core/loop.js';
import { fishGeometry } from './fishGeometry.js';
import { createSchool, stepSchool } from './boidsCore.js';

class FishMaterial extends THREE.MeshStandardNodeMaterial {

	setupPosition( builder ) {

		// Ondulation latérale : vague qui parcourt le corps vers la queue, plus ample à l'arrière.
		const phase = hash( instanceIndex ).mul( 6.2832 );
		const freq = hash( instanceIndex.add( 7 ) ).mul( 3 ).add( 9 );
		const z = positionLocal.z;
		const amount = smoothstep( 0.3, - 0.55, z ).mul( 0.09 ).add( 0.008 );
		const wave = sin( gameTime.mul( freq ).add( phase ).add( z.mul( 7 ) ) ).mul( amount );
		positionLocal.addAssign( vec3( wave, float( 0 ), float( 0 ) ) );
		return super.setupPosition( builder );

	}

}

/**
 * Abris des poissons territoriaux : les colonies d'un type de flore (anchors du placement)
 * les plus proches d'un point, dans une plage de profondeur.
 * spec : { type, near:[x,z], within, count, lift, depth?:[min,max] }
 */
export function pickHomes( anchors, spec ) {

	const src = anchors[ spec.type ] || [];
	const [ nx, nz ] = spec.near;
	const cand = [];
	for ( let i = 0; i < src.length; i += 4 ) {

		const d = Math.hypot( src[ i ] - nx, src[ i + 2 ] - nz );
		const depth = - src[ i + 1 ];
		if ( d > spec.within ) continue;
		if ( spec.depth && ( depth < spec.depth[ 0 ] || depth > spec.depth[ 1 ] ) ) continue;
		cand.push( d, i );

	}

	// Les plus proches d'abord, en sautant les voisins trop serrés (abris espacés de 2 m).
	const order = [];
	for ( let k = 0; k < cand.length; k += 2 ) order.push( k );
	order.sort( ( a, b ) => cand[ a ] - cand[ b ] );
	const homes = [];
	for ( const k of order ) {

		const i = cand[ k + 1 ];
		const x = src[ i ], y = src[ i + 1 ], z = src[ i + 2 ];
		let ok = true;
		for ( let h = 0; h < homes.length && ok; h += 3 ) ok = Math.hypot( homes[ h ] - x, homes[ h + 2 ] - z ) > 2;
		if ( ok ) homes.push( x, y + spec.lift * src[ i + 3 ], z );
		if ( homes.length / 3 >= spec.count ) break;

	}

	return homes;

}

export function createSchools( world, hf, { fishScale = 1, freeze = false, worldModuleUrl, anchors = {}, player = null } ) {

	const group = new THREE.Group();
	group.name = 'schools';
	const list = [];
	for ( const cfg of world.schools ) {

		// Espèce territoriale sans abri disponible : on la retire plutôt que de la laisser errer.
		if ( ! cfg.homesFrom ) { list.push( cfg ); continue; }
		const homes = pickHomes( anchors, cfg.homesFrom );
		if ( homes.length ) list.push( Object.assign( {}, cfg, { homes, count: cfg.perHome ? cfg.perHome * homes.length / 3 : cfg.count } ) );

	}

	const schools = list.map( ( cfg, k ) => {

		// Les petits groupes (requins…) gardent leur effectif ; les bancs suivent la qualité (min. 10).
		const count = cfg.homes || cfg.count <= 10 ? cfg.count : Math.max( 10, Math.round( cfg.count * fishScale ) );
		const geo = fishGeometry( cfg.colors, cfg.shape );
		const mat = new FishMaterial( { roughness: 0.45, metalness: 0.1, vertexColors: true, side: THREE.DoubleSide } );
		mat.name = 'Fish.' + cfg.species;
		const mesh = new THREE.InstancedMesh( geo, mat, count );
		mesh.name = 'school.' + cfg.species;
		mesh.userData.length = cfg.length;
		mesh.frustumCulled = false;
		mesh.instanceMatrix.setUsage( THREE.DynamicDrawUsage );
		group.add( mesh );
		const sizes = new Float32Array( count );
		for ( let i = 0; i < count; i ++ ) sizes[ i ] = cfg.length * ( 0.8 + ( ( i * 7919 ) % 100 ) / 250 );
		return {
			cfg: Object.assign( { seed: world.seed + k }, cfg, { count, colors: undefined, shape: undefined, homesFrom: undefined } ),
			mesh, count, sizes,
			pos: new Float32Array( count * 3 ),
			vel: new Float32Array( count * 3 ),
			dir: new Float32Array( count * 3 ).fill( 0 ),
			stamp: 0,
			ready: false
		};

	} );

	let worker = null;
	let syncSchools = null;
	const clock = { last: performance.now() };

	if ( freeze ) {

		// Captures reproductibles : simulation synchrone, déterministe, puis figée.
		syncSchools = schools.map( ( s ) => createSchool( s.cfg, hf.height ) );
		syncSchools.forEach( ( sim, k ) => {

			if ( player ) Object.assign( sim.player, player );
			for ( let i = 0; i < 240; i ++ ) stepSchool( sim, 1 / 30 );
			schools[ k ].pos.set( sim.pos ); schools[ k ].vel.set( sim.vel ); schools[ k ].ready = true;

		} );

	} else {

		worker = new Worker( new URL( './boids.worker.js', import.meta.url ), { type: 'module' } );
		worker.onmessage = ( e ) => {

			const { index, buffer } = e.data;
			const s = schools[ index ];
			const f = new Float32Array( buffer );
			s.pos.set( f.subarray( 0, s.count * 3 ) );
			s.vel.set( f.subarray( s.count * 3, s.count * 6 ) );
			s.stamp = performance.now();
			s.ready = true;
			worker.postMessage( { type: 'return', index, buffer }, [ buffer ] );

		};

		worker.onerror = ( e ) => console.error( 'Worker des poissons :', e.message );
		worker.postMessage( { type: 'init', worldModule: worldModuleUrl, schools: schools.map( ( s ) => s.cfg ) } );

	}

	const playerMsg = { type: 'player', player: { x: 0, y: 0, z: 0, fx: 0, fz: - 1, speed: 0, lamp: 0 } };
	let sendTimer = 0;

	function writeMatrices( s, dt ) {

		const arr = s.mesh.instanceMatrix.array;
		const ahead = s.stamp ? Math.min( ( performance.now() - s.stamp ) / 1000, 0.1 ) : 0;
		const turn = Math.min( 1, dt * 5 );
		for ( let i = 0; i < s.count; i ++ ) {

			const i3 = i * 3;
			const vx = s.vel[ i3 ], vy = s.vel[ i3 + 1 ], vz = s.vel[ i3 + 2 ];
			// Cap lissé (jamais de rotation instantanée).
			let fx = s.dir[ i3 ], fy = s.dir[ i3 + 1 ], fz = s.dir[ i3 + 2 ];
			const vl = Math.hypot( vx, vy, vz ) || 1;
			if ( fx === 0 && fy === 0 && fz === 0 ) { fx = vx / vl; fy = vy / vl; fz = vz / vl; }
			fx += ( vx / vl - fx ) * turn; fy += ( vy / vl - fy ) * turn; fz += ( vz / vl - fz ) * turn;
			const fl = Math.hypot( fx, fy, fz ) || 1;
			fx /= fl; fy /= fl; fz /= fl;
			s.dir[ i3 ] = fx; s.dir[ i3 + 1 ] = fy; s.dir[ i3 + 2 ] = fz;
			// Repère : droite = haut × avant, haut' = avant × droite.
			let rx = fz, rz = - fx; // (0,1,0) × f
			const rl = Math.hypot( rx, rz ) || 1;
			rx /= rl; rz /= rl;
			const ux = fy * rz, uy = fz * rx - fx * rz, uz = - fy * rx;
			const k = s.sizes[ i ];
			const o = i * 16;
			arr[ o ] = rx * k; arr[ o + 1 ] = 0; arr[ o + 2 ] = rz * k; arr[ o + 3 ] = 0;
			arr[ o + 4 ] = ux * k; arr[ o + 5 ] = uy * k; arr[ o + 6 ] = uz * k; arr[ o + 7 ] = 0;
			arr[ o + 8 ] = fx * k; arr[ o + 9 ] = fy * k; arr[ o + 10 ] = fz * k; arr[ o + 11 ] = 0;
			arr[ o + 12 ] = s.pos[ i3 ] + vx * ahead;
			arr[ o + 13 ] = s.pos[ i3 + 1 ] + vy * ahead;
			arr[ o + 14 ] = s.pos[ i3 + 2 ] + vz * ahead;
			arr[ o + 15 ] = 1;

		}

		s.mesh.instanceMatrix.needsUpdate = true;

	}

	return {
		group,
		/** Position d'un poisson du premier banc de l'espèce (pour les sons) ; faux si absent. */
		positionOf( species, out ) {

			for ( let k = 0; k < schools.length; k ++ ) {

				const s = schools[ k ];
				if ( s.cfg.species !== species || ! s.ready ) continue;
				out.x = s.pos[ 0 ]; out.y = s.pos[ 1 ]; out.z = s.pos[ 2 ];
				return true;

			}

			return false;

		},
		update( dt, player ) {

			for ( let k = 0; k < schools.length; k ++ ) {

				const s = schools[ k ];
				s.mesh.visible = s.ready;
				if ( s.ready ) writeMatrices( s, freeze ? 1 : dt );

			}

			if ( worker ) {

				sendTimer += dt;
				if ( sendTimer > 0.1 ) {

					sendTimer = 0;
					Object.assign( playerMsg.player, player );
					worker.postMessage( playerMsg );

				}

			}

		},
		dispose() {

			if ( worker ) worker.terminate();

		}
	};

}
