// Confort VR : vignettage qui resserre doucement le champ de vision pendant le déplacement et la
// rotation continue (réglable, 0 = jamais). Anneau sombre à 1 m devant les yeux (assez loin pour
// que les deux yeux le voient presque pareil), enfant de la caméra, dessiné par-dessus tout : rendu
// dans chaque œil, sans post-traitement. Invisible hors VR.

import * as THREE from 'three/webgpu';
import { uniform, positionLocal, smoothstep, mix, vec3 } from 'three/tsl';

export function createComfort( camera ) {

	const amount = uniform( 0 );
	const geo = new THREE.RingGeometry( 0.2, 3.5, 64, 1 );
	const mat = new THREE.MeshBasicNodeMaterial( { transparent: true, depthTest: false, depthWrite: false } );
	mat.fog = false;
	mat.colorNode = vec3( 0.005, 0.02, 0.03 );
	// Bord intérieur du noir : se rapproche du centre quand amount monte (demi-angle 52° → 29°).
	const r = positionLocal.xy.length();
	const edge = mix( 1.3, 0.55, amount );
	mat.opacityNode = smoothstep( edge, edge.add( 0.35 ), r ).mul( amount.mul( 4 ).min( 1 ) );
	const ring = new THREE.Mesh( geo, mat );
	ring.position.z = - 1;
	ring.renderOrder = 1000;
	ring.frustumCulled = false;
	ring.visible = false;
	camera.add( ring );

	let level = 0;

	return {
		/** strength : réglage (0 à 1) ; speed : m/s ; turnRate : rad/s (rotation continue). */
		update( dt, active, strength, speed, turnRate ) {

			ring.visible = active && strength > 0;
			if ( ! ring.visible ) { level = 0; amount.value = 0; return; }
			const motion = Math.min( 1, Math.max( 0, ( speed - 0.25 ) / 1.2 ) + Math.abs( turnRate ) / 1.2 );
			// Monte vite (avant l'inconfort), redescend lentement.
			const k = motion > level ? Math.min( 1, dt * 6 ) : Math.min( 1, dt * 1.5 );
			level += ( motion - level ) * k;
			amount.value = level * strength;

		}
	};

}
