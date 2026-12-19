// Son du jeu : moteur audio, respiration, houle, sons localisés. Démarre au premier geste.

import * as THREE from 'three/webgpu';
import { AudioEngine } from '../audio/audioEngine.js';
import { createBreathingSound } from '../audio/breathing.js';
import { createAmbience } from '../audio/ambience.js';
import { createSpatialSound } from '../audio/spatial.js';

export function createGameSound( W ) {

	const { world, hf, schools } = W;
	const audio = new AudioEngine();
	let breath = null, ambience = null, spatial = null;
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
