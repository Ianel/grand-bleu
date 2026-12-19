// Son du jeu : moteur audio, respiration, houle, sons localisés. Démarre au premier geste.

import * as THREE from 'three/webgpu';
import { AudioEngine } from '../audio/audioEngine.js';
import { createBreathingSound } from '../audio/breathing.js';
import { createAmbience } from '../audio/ambience.js';
import { createSpatialSound } from '../audio/spatial.js';

export function createGameSound( W ) {

	const { world, hf, schools } = W;
	const audio = new AudioEngine();
	let breath = null, ambience = null, spatial = null, motor = null;
	let timer = 0;
	const fwd = new THREE.Vector3(), up = new THREE.Vector3(), quat = new THREE.Quaternion();

	return {
		audio,
		get breath() {

			return breath;

		},
		async start() {

			if ( ambience ) return audio.start();
			try {

				await audio.start();
				breath = createBreathingSound( audio );
				motor = createMotor( audio );
				ambience = createAmbience( audio );
				spatial = createSpatialSound( audio, {
					sounds: world.sounds, seed: world.seed, height: hf.height, sandiness: hf.sandiness,
					followers: Object.fromEntries( ( world.sounds || [] ).filter( ( s ) => s.follow )
						.map( ( s ) => [ s.follow, ( out ) => schools.positionOf( s.follow, out ) ] ) )
				} );

			} catch ( e ) {

				console.warn( 'Son indisponible :', e );

			}

		},
		/** Scooter : bourdonnement étouffé, plus aigu avec la vitesse. */
		setScooter( on, speed = 0 ) {

			if ( motor ) motor.set( on, speed );

		},
		update( dt, camPos, camera ) {

			if ( ! ambience ) return;
			timer += dt;
			if ( timer > 0.1 ) {

				timer = 0;
				audio.setUnderwater( camPos.y < 0 );
				ambience.update( Math.max( 0, - camPos.y ) );

			}

			camera.getWorldDirection( fwd );
			up.set( 0, 1, 0 ).applyQuaternion( camera.getWorldQuaternion( quat ) );
			spatial.update( dt, camPos, fwd, up, camPos.y < 0 );

		}
	};

}

function createMotor( audio ) {

	const ctx = audio.ctx;
	const osc = ctx.createOscillator();
	osc.type = 'sawtooth';
	osc.frequency.value = 90;
	const lp = ctx.createBiquadFilter();
	lp.type = 'lowpass'; lp.frequency.value = 500;
	const gain = ctx.createGain();
	gain.gain.value = 0;
	osc.connect( lp ).connect( gain ).connect( audio.master );
	osc.start();
	return {
		set( on, speed ) {

			const t = ctx.currentTime;
			gain.gain.setTargetAtTime( on ? 0.05 + speed * 0.02 : 0, t, 0.3 );
			osc.frequency.setTargetAtTime( 80 + speed * 40, t, 0.4 );

		}
	};

}
