// Nage du plongeur : inertie, traînée quadratique, poussée dans la direction du regard,
// flottabilité réelle (buoyancy.js), houle, collisions sphère contre relief et coraux.
// Reçoit des intentions, jamais des touches.

import * as THREE from 'three/webgpu';
import { createDiver, netBuoyancyForce, totalMass, neutralBcdGas, pressureBar, SEAWATER_DENSITY } from './buoyancy.js';
import { surgeForce } from '../ocean/currents.js';

const DRAG_K = 0.5 * SEAWATER_DENSITY * 0.9 * 0.12;   // ½ ρ Cd A ≈ 55 N/(m/s)²
const CRUISE = 0.8, SPRINT = 1.3, SCOOTER = 2.5;        // m/s
const VERTICAL = 0.5;                                   // m/s (Espace / C)
// Les palmes visent une vitesse cible : réponse en ~0,5 s quand on nage, glisse de ~2,5 s
// quand on relâche (le plongeur freine en douceur). Force des palmes plafonnée.
const RESPONSE = 0.5, GLIDE = 2.5;
const F_MAX = 120, F_MAX_SPRINT = 170, F_SCOOTER = 300; // N
const RADIUS = 0.45;
const BCD_RATE = 0.0025;                                // m³ (à 1 bar) par seconde d'appui

export function createController( { rig, camera, hf, colliders, bounds, assist = true, xr } ) {

	const diver = createDiver();
	const vel = new THREE.Vector3();
	const force = new THREE.Vector3();
	const fwd = new THREE.Vector3();
	const right = new THREE.Vector3();
	const tmp = new THREE.Vector3();
	const target = new THREE.Vector3();
	const head = new THREE.Vector3();
	const before = new THREE.Vector3();
	const nrm = [ 0, 0, 0 ];
	const state = {
		yaw: 0, pitch: 0, depth: 0, speed: 0, buoyancy: 0, lung: 0, effort: 0,
		coralContact: false, // vrai pendant l'image où le plongeur heurte un corail ou un rocher du récif
		contact: [ 0, 0, 0 ], // centre de la sphère heurtée
		scooter: false,       // scooter sous-marin en marche (2,5 m/s, effort faible)
		vel, diver, assist, comfortScale: 1
	};
	const mass = totalMass( diver ) + 30; // + masse d'eau entraînée

	function trim() {

		diver.bcdGas = neutralBcdGas( diver, Math.max( 0.5, - rig.position.y ) );

	}

	function resolveTerrain() {

		const p = rig.position;
		const h = hf.height( p.x, p.z );
		hf.normal( p.x, p.z, nrm );
		// Distance signée approchée au plan tangent du relief.
		const dist = ( p.y - h ) * nrm[ 1 ];
		if ( dist < RADIUS ) {

			const push = RADIUS - dist;
			p.x += nrm[ 0 ] * push; p.y += nrm[ 1 ] * push; p.z += nrm[ 2 ] * push;
			const vn = vel.x * nrm[ 0 ] + vel.y * nrm[ 1 ] + vel.z * nrm[ 2 ];
			if ( vn < 0 ) { vel.x -= vn * nrm[ 0 ]; vel.y -= vn * nrm[ 1 ]; vel.z -= vn * nrm[ 2 ]; }

		}

	}

	function resolveColliders() {

		state.coralContact = false;
		if ( ! colliders ) return;
		const p = rig.position;
		// Sphères des zones voisines (fournies par le gestionnaire de zones).
		const lists = colliders.near( p.x, p.z );
		for ( let l = 0; l < lists.length; l ++ ) for ( let i = 0; i < lists[ l ].length; i += 4 ) {

			const data = lists[ l ];
			if ( Math.abs( p.x - data[ i ] ) > 4 || Math.abs( p.z - data[ i + 2 ] ) > 4 ) continue;
			const dx = p.x - data[ i ], dy = p.y - data[ i + 1 ], dz = p.z - data[ i + 2 ];
			const min = RADIUS * 0.8 + data[ i + 3 ];
			const d2 = dx * dx + dy * dy + dz * dz;
			if ( d2 < min * min && d2 > 1e-6 ) {

				const d = Math.sqrt( d2 );
				const nx = dx / d, ny = dy / d, nz = dz / d;
				const push = min - d;
				p.x += nx * push; p.y += ny * push; p.z += nz * push;
				const vn = vel.x * nx + vel.y * ny + vel.z * nz;
				if ( vn < 0 ) { vel.x -= vn * nx; vel.y -= vn * ny; vel.z -= vn * nz; }
				if ( vn < - 0.15 && data !== colliders.extraColliders ) {

					state.coralContact = true;
					state.contact[ 0 ] = data[ i ]; state.contact[ 1 ] = data[ i + 1 ]; state.contact[ 2 ] = data[ i + 2 ];

				}

			}

		}

	}

	return {
		state,
		trim,
		setPose( x, y, z, yawDeg, pitchDeg ) {

			rig.position.set( x, y, z );
			state.yaw = THREE.MathUtils.degToRad( yawDeg );
			state.pitch = THREE.MathUtils.degToRad( pitchDeg );
			vel.set( 0, 0, 0 );
			this.applyLook();
			trim();

		},
		applyLook() {

			rig.rotation.set( 0, state.yaw, 0 );
			if ( ! xr.isPresenting() ) camera.rotation.set( state.pitch, 0, 0, 'YXZ' );

		},
		update( dt, t, intents, lungPhase ) {

			state.depth = Math.max( 0, - rig.position.y );
			if ( dt === 0 ) {

				state.buoyancy = netBuoyancyForce( diver, state.depth, lungPhase, 1 );
				return;

			}

			// Regard (souris, manette) ; en VR le casque pilote la caméra, le jeu ne tourne que le rig.
			const turn = intents.look.dx + intents.snapTurn * Math.PI / 6;
			const turnAroundHead = turn !== 0 && xr.isPresenting();
			if ( turnAroundHead ) camera.getWorldPosition( before );
			state.yaw += turn;
			if ( ! xr.isPresenting() ) state.pitch = THREE.MathUtils.clamp( state.pitch + intents.look.dy, - 1.5, 1.5 );
			this.applyLook();
			rig.updateMatrixWorld( true );
			if ( turnAroundHead ) {

				// VR : tourner autour de la tête, pas du centre de l'espace de jeu (sinon la tête
				// décrit un arc, très inconfortable).
				camera.getWorldPosition( tmp );
				rig.position.x += before.x - tmp.x;
				rig.position.z += before.z - tmp.z;
				rig.updateMatrixWorld( true );

			}

			camera.getWorldDirection( fwd );
			right.crossVectors( fwd, camera.up ).normalize();
			// right est calculé dans le repère monde à partir du regard : valable aussi en VR.
			const p = rig.position;
			const depth = Math.max( 0, - p.y );
			state.depth = depth;

			// Poussée des palmes vers la vitesse voulue (+ compensation de la traînée).
			const vMax = state.scooter ? SCOOTER : intents.sprint ? SPRINT : CRUISE;
			const mx = THREE.MathUtils.clamp( intents.move.x, - 1, 1 ), my = THREE.MathUtils.clamp( intents.move.y, - 1, 1 );
			const up = THREE.MathUtils.clamp( intents.ascend, - 1, 1 );
			target.set( 0, 0, 0 ).addScaledVector( fwd, my * vMax ).addScaledVector( right, mx * vMax * 0.6 );
			target.y += up * VERTICAL;
			const active = mx !== 0 || my !== 0 || up !== 0;
			force.subVectors( target, vel ).multiplyScalar( mass / ( active ? RESPONSE : GLIDE ) );
			if ( active ) force.addScaledVector( target, DRAG_K * target.length() );
			// Nage par gestes (VR) : accélération ajoutée telle quelle, plus la traînée qu'elle vaincrait.
			const th = intents.thrust;
			if ( th ) force.add( tmp.set( th.x, th.y, th.z ).multiplyScalar( mass ) );
			const fLimit = state.scooter ? F_SCOOTER : intents.sprint ? F_MAX_SPRINT : F_MAX;
			if ( force.length() > fLimit ) force.setLength( fLimit );
			const strokes = th ? Math.hypot( th.x, th.y, th.z ) / 2.6 : 0; // bras : effort comme un sprint à plein
			const effortRaw = Math.min( 1, Math.max( strokes, Math.hypot( mx, my, intents.ascend ) * ( state.scooter ? 0.15 : intents.sprint ? 1 : 0.5 ) ) );
			state.effort += ( effortRaw - state.effort ) * Math.min( 1, dt * 0.5 );

			// Gilet : gonfler / purger ; assistance (mode Détente à venir) : stabilise sans intention verticale.
			if ( intents.bcd !== 0 ) {

				diver.bcdGas = THREE.MathUtils.clamp( diver.bcdGas + intents.bcd * BCD_RATE * dt * pressureBar( depth ), 0, diver.bcdMax * pressureBar( depth ) );

			} else if ( state.assist && intents.ascend === 0 && depth > 1 ) {

				const target = neutralBcdGas( diver, depth );
				diver.bcdGas += ( target - diver.bcdGas ) * Math.min( 1, dt * 0.6 );

			}

			// Flottabilité (fraction immergée près de la surface : la tête sort de l'eau).
			const submersion = THREE.MathUtils.clamp( ( 0.15 - p.y ) / 0.5, 0, 1 );
			const fb = netBuoyancyForce( diver, depth, lungPhase, submersion );
			state.buoyancy = fb;
			force.y += fb;

			// Houle (réduite en VR pour le confort) et courant de bord de zone.
			surgeForce( p.x, p.y, p.z, t, tmp, state.comfortScale );
			force.add( tmp );
			const edge = bounds.halfSize;
			const ex = Math.abs( p.x ) - edge, ez = Math.abs( p.z ) - edge;
			if ( ex > 0 ) force.x -= Math.sign( p.x ) * ex * 18;
			if ( ez > 0 ) force.z -= Math.sign( p.z ) * ez * 18;

			// Traînée quadratique.
			const sp = vel.length();
			if ( sp > 1e-5 ) force.addScaledVector( vel, - DRAG_K * sp );
			vel.addScaledVector( force, dt / mass );
			p.addScaledVector( vel, dt );

			resolveTerrain();
			resolveColliders();
			state.speed = vel.length();
			camera.getWorldPosition( head );

		},
		headPosition() {

			return head;

		},
		rightVector() {

			return right;

		}
	};

}
