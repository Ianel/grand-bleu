// Une plongée : mise à l'eau (bascule arrière depuis le bateau), air, sécurité, froid, fiche,
// retour à bord par l'échelle, panne d'air (fondu au noir). Les modes : Détente (air illimité,
// gilet assisté, aucune alerte) et Réaliste (tout actif).

import * as THREE from 'three/webgpu';
import { createTank, breathe, airStatus, minutesToReserve } from '../dive/air.js';
import { createSafety, updateSafety } from '../dive/safety.js';
import { createThermal, updateThermal } from '../dive/thermal.js';
import { createRecord, trackRecord, resetTracking, addOnce } from '../dive/record.js';
import { createDiver, neutralBcdGas } from '../player/buoyancy.js';

const ENTRY = 2.4;      // s : bascule arrière
const LADDER = 3;       // m : portée de l'échelle
const FADE = 2.5;       // s : fondu au noir (panne d'air)

export function createDive( { engine, controller, W, fade, toast, prefs = null } ) {

	const { playerRig, camera } = engine;
	const { boat, world } = W;
	const local = new THREE.Vector3();
	const ladder = new THREE.Vector3();
	const seat = new THREE.Vector3(), splash = new THREE.Vector3();

	const state = {
		active: false, choices: null,
		tank: createTank(), safety: createSafety(), thermal: createThermal(), record: null,
		entry: 0,            // s restantes de bascule (0 = libre)
		fading: 0,           // s de fondu restantes (panne d'air)
		nearLadder: false,
		airLow: false, onEnd: null
	};

	/** Point du bateau (repère local) en coordonnées du monde. */
	function boatPoint( x, y, z, out ) {

		boat.group.updateMatrixWorld();
		return out.set( x, y, z ).applyMatrix4( boat.group.matrixWorld );

	}

	function begin( choices, { pos = null, look = null } = {} ) {

		const realistic = choices.mode === 'realistic';
		state.choices = choices;
		state.active = true;
		state.tank = createTank();
		state.safety = createSafety();
		state.thermal = createThermal();
		state.record = createRecord( { world: world.id, worldName: world.name, mode: choices.mode, wetsuit: choices.wetsuit, time: choices.time, airStart: state.tank.pressure } );
		resetTracking();
		state.airLow = false;
		state.fading = 0;
		fade( 0 );

		// Équipement : sans combinaison, pas de néoprène et moins de plomb.
		Object.assign( controller.state.diver, createDiver( choices.wetsuit ? {} : { wetsuitGas: 0, lead: 3 } ) );
		controller.state.assist = ! realistic;

		if ( pos ) {

			// Départ direct (débogage, captures) : pas de bascule.
			const y = Math.max( Math.min( pos[ 1 ], 0.1 ), W.hf.height( pos[ 0 ], pos[ 2 ] ) + 0.8 );
			controller.setPose( pos[ 0 ], y, pos[ 2 ], look ? look[ 0 ] : 0, look ? look[ 1 ] : 0 );
			state.entry = 0;
			return;

		}

		// Assis sur le bord tribord, dos à l'eau, puis bascule arrière.
		boatPoint( 1.6, 1.55, 0.5, seat );
		boatPoint( 3.6, - 1.4, 0.5, splash );
		const yaw = THREE.MathUtils.radToDeg( boat.group.rotation.y ) - 90; // regard vers l'intérieur du bateau
		controller.setPose( seat.x, seat.y, seat.z, yaw, - 5 );
		controller.state.diver.bcdGas = neutralBcdGas( controller.state.diver, 1.5 ) * 1.6; // gilet gonflé en surface
		// VR et « mouvements réduits » : pas de bascule (la caméra ne pivote pas), fondu seul.
		state.entry = engine.renderer.xr.isPresenting || ( prefs && prefs.settings.reduceMotion ) ? 0.01 : ENTRY;
		if ( engine.renderer.xr.isPresenting ) {

			// VR : pas de rotation imposée de la caméra, on passe directement dans l'eau.
			controller.setPose( splash.x, splash.y, splash.z, yaw + 180, 0 );

		}

	}

	/** Bascule : le rig suit un arc arrière, la caméra pivote vers le ciel puis vers l'eau. */
	function entryStep( dt ) {

		state.entry = Math.max( 0, state.entry - dt );
		const u = 1 - state.entry / ENTRY;
		const e = u * u * ( 3 - 2 * u );
		const p = playerRig.position;
		p.lerpVectors( seat, splash, e );
		p.y += Math.sin( Math.PI * e ) * 0.6;
		camera.rotation.set( - 0.08 + e * Math.PI * 0.9, 0, 0, 'YXZ' );
		if ( state.entry === 0 ) {

			// Dans l'eau : on se retourne vers le large, regard légèrement vers le bas.
			controller.setPose( p.x, p.y, p.z, THREE.MathUtils.radToDeg( boat.group.rotation.y ) + 90, - 20 );
			controller.state.vel.set( 0, - 0.6, 0 );
			if ( W.bubbles ) W.bubbles.exhale( 60, 1.2 );

		}

	}

	function end( reason ) {

		if ( ! state.active ) return null;
		state.active = false;
		const r = state.record;
		r.end = reason;
		r.airEnd = state.tank.pressure;
		r.safety = { ...state.safety.events };
		if ( state.onEnd ) state.onEnd( r );
		return r;

	}

	return {
		state,
		begin,
		end,
		get busy() {

			return state.entry > 0 || state.fading > 0;

		},
		/** À chaque image pendant la plongée. intents : intentions du joueur ; poi : lieu visité (id). */
		update( dt, intents, camPos ) {

			if ( ! state.active ) return;
			if ( state.entry > 0 ) { entryStep( dt ); return; }

			const depth = Math.max( 0, - playerRig.position.y );
			const c = state.choices;
			const realistic = c.mode === 'realistic';
			updateThermal( state.thermal, dt, world.water.temperature, c.wetsuit, depth );
			if ( realistic ) {

				const kg = breathe( state.tank, dt, depth, controller.state.effort, state.thermal.cold, { scooter: controller.state.scooter } );
				controller.state.diver.airMass = Math.max( 0, controller.state.diver.airMass - kg );
				updateSafety( state.safety, depth, dt );
				const status = airStatus( state.tank );
				if ( status === 'reserve' && ! state.airLow ) { state.airLow = true; toast( 'Réserve d\'air (50 bar) : remontez tranquillement.', 4000 ); }
				if ( status === 'empty' && state.fading === 0 ) state.fading = FADE;

			}

			trackRecord( state.record, dt, camPos.x, camPos.y, camPos.z );

			if ( state.fading > 0 ) {

				state.fading = Math.max( 0, state.fading - dt );
				fade( 1 - state.fading / FADE );
				if ( state.fading === 0 ) end( 'air' );
				return;

			}

			// Échelle du bateau (poupe) : en surface, à portée, clic gauche pour remonter à bord.
			boatPoint( 0, 0, - 5.9, ladder );
			const near = depth < 1.2 && Math.hypot( ladder.x - camPos.x, ladder.z - camPos.z ) < LADDER;
			if ( near && ! state.nearLadder ) toast( 'Clic gauche : remonter à bord', 3000 );
			state.nearLadder = near;
			if ( near && intents.pressed.interact ) end( 'boat' );

		},
		/** Données de l'ordinateur de plongée. */
		readout( out ) {

			const depth = Math.max( 0, - playerRig.position.y );
			const realistic = state.choices && state.choices.mode === 'realistic';
			out.depth = depth;
			out.maxDepth = state.record ? state.record.maxDepth : 0;
			out.time = state.record ? state.record.duration : 0;
			out.air = realistic ? state.tank.pressure : null;
			out.airMinutes = realistic ? minutesToReserve( state.tank, depth, controller.state.effort, state.thermal.cold ) : null;
			out.rate = state.safety.rate;
			out.temperature = world.water.temperature;
			out.heading = ( ( - THREE.MathUtils.radToDeg( controller.state.yaw ) % 360 ) + 360 ) % 360;
			out.alerts = realistic;
			out.fastAscent = realistic && state.safety.fastAscent;
			out.tooDeep = realistic && state.safety.tooDeep;
			out.stop = realistic ? state.safety.stop : 'none';
			out.stopTime = state.safety.stopTime;
			out.airLow = realistic && state.tank.pressure <= state.tank.reserve;
			out.cold = state.thermal.cold;
			return out;

		},
		visit( id ) {

			return state.record && addOnce( state.record.pois, id );

		}
	};

}
