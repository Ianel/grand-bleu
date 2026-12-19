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

export function createSchools( world, hf, { fishScale = 1, freeze = false, worldModuleUrl } ) {

	const group = new THREE.Group();
	group.name = 'schools';
	const schools = world.schools.map( ( cfg, k ) => {

		const count = Math.max( 10, Math.round( cfg.count * fishScale ) );
		const geo = fishGeometry( cfg.colors );
		const mat = new FishMaterial( { roughness: 0.45, metalness: 0.1, vertexColors: true, side: THREE.DoubleSide } );
		mat.name = 'Fish.' + cfg.species;
		const mesh = new THREE.InstancedMesh( geo, mat, count );
		mesh.name = 'school.' + cfg.species;
		mesh.frustumCulled = false;
		mesh.instanceMatrix.setUsage( THREE.DynamicDrawUsage );
		group.add( mesh );
		const sizes = new Float32Array( count );
		for ( let i = 0; i < count; i ++ ) sizes[ i ] = cfg.length * ( 0.8 + ( ( i * 7919 ) % 100 ) / 250 );
		return {
			cfg: Object.assign( { seed: world.seed + k }, cfg, { count } ),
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

	const playerMsg = { type: 'player', player: { x: 0, y: 0, z: 0, speed: 0, lamp: 0 } };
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
