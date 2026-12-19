// Lumières : soleil filtré par la profondeur + caustiques, lumière ambiante du ciel filtrée,
// lampe torche (trajet court lampe → objet, donc vraies couleurs en profondeur).

import * as THREE from 'three/webgpu';
import { Fn, uniform, positionWorld, normalWorld, exp, distance, mix, max, float, vec3 } from 'three/tsl';
import { water, downwelling } from './waterMedium.js';

export function createLighting( { scene, camera, caustics } ) {

	// Soleil : l'intensité est entièrement portée par le colorNode (r187 ignore alors light.intensity).
	const sun = new THREE.DirectionalLight( 0xffffff, 1 );
	const depth = max( positionWorld.y.negate(), 0 );
	// Trajet oblique du rayon réfracté jusqu'au point : profondeur / cos(angle).
	const slant = depth.div( max( water.refrDir.y.negate(), 0.3 ) );
	const sunNode = ( c ) => water.sunColor.mul( downwelling( slant ) ).mul( c.causticsAt( positionWorld ) );
	sun.colorNode = sunNode( caustics );
	scene.add( sun );
	scene.add( sun.target );

	// Lumière diffuse du ciel : plus forte sur les faces tournées vers la surface.
	const ambient = new THREE.AmbientLight( 0xffffff, 1 );
	const facing = mix( float( 0.35 ), float( 1.0 ), normalWorld.y.mul( 0.5 ).add( 0.5 ) );
	ambient.colorNode = vec3( 0.75, 0.85, 1.0 ).mul( water.ambient ).mul( downwelling( depth ) ).mul( facing );
	scene.add( ambient );

	// Lampe torche, enfant de la caméra. Éteinte par intensité nulle (pas de recompilation).
	const lampPower = uniform( 0 );
	const lampPos = uniform( new THREE.Vector3() );
	const lamp = new THREE.SpotLight( 0xfff5e6, 0, 0, THREE.MathUtils.degToRad( 24 ), 0.85, 2 );
	// r187 : pour une SpotLight, colorNode est un « projecteur » Fn(coordonnée) multiplié par
	// couleur × intensité (SpotLightNode.setupDirect). On s'en sert pour l'absorption lampe → objet.
	lamp.colorNode = Fn( () => exp( water.extinction.negate().mul( distance( lampPos, positionWorld ) ) ) );
	lamp.position.set( 0.12, - 0.1, 0 );
	lamp.target.position.set( 0.05, - 0.15, - 3 );
	camera.add( lamp );
	camera.add( lamp.target );

	const tmp = new THREE.Vector3();
	const state = { lampOn: false, lampIntensity: 15 };

	return {
		sun, ambient, lamp, lampPos, lampPower, state,
		/** Change la source des caustiques (ex. version chromatique en qualité Haute). */
		setCaustics( c ) {

			sun.colorNode = sunNode( c );

		},
		/** VR : la lampe suit la main droite (bout de la torche) ; detachLamp la rend à la caméra. */
		attachLamp( grip ) {

			grip.add( lamp, lamp.target );
			lamp.position.set( 0, - 0.01, - 0.16 );
			lamp.target.position.set( 0, - 0.01, - 3 );

		},
		detachLamp() {

			camera.add( lamp, lamp.target );
			lamp.position.set( 0.12, - 0.1, 0 );
			lamp.target.position.set( 0.05, - 0.15, - 3 );

		},
		setLamp( on ) {

			state.lampOn = on;
			lampPower.value = on ? state.lampIntensity : 0;
			lamp.intensity = lampPower.value;

		},
		toggleLamp() {

			this.setLamp( ! state.lampOn );

		},
		update() {

			// Le soleil suit le joueur (lumière directionnelle : seule la direction compte).
			// Absorption lampe → objet : depuis la lampe elle-même (main droite en VR).
			lamp.getWorldPosition( lampPos.value );
			camera.getWorldPosition( tmp );
			// Sous l'eau : direction réfractée ; au-dessus : direction réelle du soleil.
			if ( tmp.y < 0 ) sun.position.copy( tmp ).addScaledVector( water.refrDir.value, - 50 );
			else sun.position.copy( tmp ).addScaledVector( water.sunDir.value, 50 );
			sun.target.position.copy( tmp );
			sun.target.updateMatrixWorld();

		}
	};

}
