// Corps en VR : les gants (et la lampe, et l'ordinateur au poignet) suivent les manettes ou les
// mains suivies ; nage par gestes des bras ; ordinateur qui grossit quand on le regarde.
// Les groupes de manettes sont pris au renderer actif au début de chaque session (le moteur peut
// avoir remplacé son renderer pour la VR) et rendus à la fin.

import * as THREE from 'three/webgpu';
import { createSwimGestures } from './swimGestures.js';

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Vector3(), _w = new THREE.Vector3();
const TIPS = [ 'index-finger-tip', 'middle-finger-tip', 'ring-finger-tip' ];

export function createVRRig( { engine, body, lighting, computer, settings } ) {

	const rig = engine.playerRig;
	const gestures = createSwimGestures();
	// Par côté (0 gauche, 1 droite) : groupe de la poignée, main suivie, source d'entrée.
	const sides = [ { grip: null, hand: null, source: null }, { grip: null, hand: null, source: null } ];
	const slots = [];
	const input = [ { held: false, x: 0, y: 0, z: 0 }, { held: false, x: 0, y: 0, z: 0 } ];
	const inputs = [ null, null ];
	let active = false, read = 0;

	function onConnected( e ) {

		const src = e.data, slot = this.userData.slot;
		const side = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : - 1;
		if ( side < 0 ) return;
		slot.side = side;
		sides[ side ].grip = slot.grip;
		sides[ side ].hand = slot.hand;
		sides[ side ].source = src;
		body.attachHand( side, slot.grip );
		if ( side === 1 ) lighting.attachLamp( slot.grip );

	}

	function onDisconnected() {

		const slot = this.userData.slot;
		if ( slot.side === undefined ) return;
		sides[ slot.side ].source = null;

	}

	return {
		gestures,
		start() {

			const xr = engine.renderer.xr;
			for ( let i = 0; i < 2; i ++ ) {

				const slot = { grip: xr.getControllerGrip( i ), hand: xr.getHand( i ) };
				slot.grip.userData.slot = slot;
				slot.grip.addEventListener( 'connected', onConnected );
				slot.grip.addEventListener( 'disconnected', onDisconnected );
				rig.add( slot.grip, slot.hand );
				slots.push( slot );

			}

			active = true;
			gestures.reset();

		},
		end() {

			for ( const s of slots ) {

				s.grip.removeEventListener( 'connected', onConnected );
				s.grip.removeEventListener( 'disconnected', onDisconnected );
				s.grip.removeFromParent();
				s.hand.removeFromParent();

			}

			slots.length = 0;
			for ( const s of sides ) { s.grip = null; s.hand = null; s.source = null; }
			body.detachHands();
			lighting.detachLamp();
			computer.group.scale.setScalar( 1 );
			active = false;
			gestures.reset();

		},
		/** Main i : manette tenue (poignée) ou poing fermé (main suivie). */
		held( i ) {

			const s = sides[ i ];
			if ( ! s.source ) return false;
			if ( s.source.hand && s.hand && s.hand.joints && s.hand.joints.wrist ) {

				// Poing : bouts des doigts près du poignet.
				const w = s.hand.joints.wrist.position;
				let d = 0;
				for ( const t of TIPS ) { const j = s.hand.joints[ t ]; if ( ! j ) return false; d += j.position.distanceTo( w ); }
				return d / TIPS.length < 0.1;

			}

			const b = s.source.gamepad && s.source.gamepad.buttons[ 1 ];
			return !! b && b.value > 0.5;

		},
		/** À chaque image, avant le contrôleur : remplit intents.thrust (nage par gestes). */
		update( dt, intents ) {

			const th = intents.thrust;
			th.x = th.y = th.z = 0;
			if ( ! active ) return;
			rig.updateMatrixWorld( true );
			for ( let i = 0; i < 2; i ++ ) {

				const s = sides[ i ];
				if ( ! s.source || ! s.grip || ! s.grip.visible ) { inputs[ i ] = null; continue; }
				s.grip.getWorldPosition( _v ).sub( rig.position ); // orienté monde, sans la translation
				const p = input[ i ];
				p.held = this.held( i ); p.x = _v.x; p.y = _v.y; p.z = _v.z;
				inputs[ i ] = p;

			}

			const t = gestures.update( dt, inputs );
			if ( settings.vrSwim !== 'sticks' ) { th.x = t.x; th.y = t.y; th.z = t.z; }

			// Ordinateur : grossit (×1,6) quand l'écran fait face aux yeux, à moins de 45 cm.
			const g = computer.group;
			g.getWorldPosition( _w );
			engine.camera.getWorldPosition( _e );
			_n.set( 0, 1, 0 ).transformDirection( g.matrixWorld );
			const toEye = _e.sub( _w );
			const dist = toEye.length();
			const facing = dist > 1e-4 ? _n.dot( toEye.divideScalar( dist ) ) : 0;
			const want = facing > 0.75 && dist < 0.45 ? 1 : 0;
			read += ( want - read ) * Math.min( 1, dt * 6 );
			g.scale.setScalar( 1 + read * 0.6 );

		}
	};

}
