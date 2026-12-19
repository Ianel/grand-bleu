// Scooter sous-marin (R) : tenu devant soi à deux mains, 2,5 m/s, hélice qui tourne, bourdonnement
// du moteur. La vitesse et la poussée sont dans controller.js (state.scooter).

import * as THREE from 'three/webgpu';

export function createScooter( camera ) {

	const group = new THREE.Group();
	group.name = 'scooter';
	const yellow = new THREE.MeshStandardNodeMaterial( { color: 0xe0b020, roughness: 0.45 } );
	const dark = new THREE.MeshStandardNodeMaterial( { color: 0x1d2024, roughness: 0.6 } );
	const body = new THREE.Mesh( new THREE.CapsuleGeometry( 0.11, 0.32, 6, 16 ), yellow );
	body.rotation.x = Math.PI / 2;
	const shroud = new THREE.Mesh( new THREE.TorusGeometry( 0.13, 0.018, 8, 24 ), dark );
	shroud.position.z = 0.27;
	const prop = new THREE.Mesh( new THREE.BoxGeometry( 0.2, 0.02, 0.008 ), dark );
	prop.position.z = 0.27;
	const handle = new THREE.Mesh( new THREE.BoxGeometry( 0.42, 0.025, 0.04 ), dark );
	handle.position.set( 0, 0.05, 0.12 );
	group.add( body, shroud, prop, handle );
	group.position.set( 0, - 0.3, - 0.62 );
	group.visible = false;
	group.traverse( ( m ) => { if ( m.isMesh ) m.frustumCulled = false; } );
	camera.add( group );

	let on = false, spin = 0;

	return {
		get on() {

			return on;

		},
		toggle() {

			on = ! on;
			group.visible = on;
			return on;

		},
		set( v ) {

			on = v;
			group.visible = v;

		},
		update( dt, speed ) {

			if ( ! on ) return;
			spin += dt * ( 8 + speed * 30 );
			prop.rotation.z = spin;

		}
	};

}
