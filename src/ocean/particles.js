// Particules en suspension (« neige marine ») : un seul maillage de petits quadrilatères,
// recyclés entièrement sur le GPU autour de la caméra et entraînés par le courant.
// Elles s'allument dans le faisceau de la lampe.

import * as THREE from 'three/webgpu';
import {
	Fn, attribute, uniform, vec3, float, mod, normalize, cross, max, length, smoothstep, sin, dot, pow, exp,
	distance, positionWorld, cameraPosition
} from 'three/tsl';
import { createRng } from '../core/rng.js';
import { gameTime } from '../core/loop.js';
import { water, downwelling } from './waterMedium.js';

export function createParticles( { count = 600, box = 22, lighting, current = [ 0.04, 0, 0.02 ] } ) {

	const rng = createRng( 99 );
	const corners = new Float32Array( count * 4 * 2 );
	const seeds = new Float32Array( count * 4 * 4 );
	const index = new Uint32Array( count * 6 );
	const C = [ - 1, - 1, 1, - 1, 1, 1, - 1, 1 ];
	for ( let i = 0; i < count; i ++ ) {

		const s = [ rng(), rng(), rng(), rng() ];
		for ( let v = 0; v < 4; v ++ ) {

			corners.set( [ C[ v * 2 ], C[ v * 2 + 1 ] ], ( i * 4 + v ) * 2 );
			seeds.set( s, ( i * 4 + v ) * 4 );

		}

		index.set( [ i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3 ], i * 6 );

	}

	const geometry = new THREE.BufferGeometry();
	// La position réelle est calculée dans le shader ; l'attribut sert au nombre de sommets.
	geometry.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( count * 4 * 3 ), 3 ) );
	geometry.setAttribute( 'corner', new THREE.BufferAttribute( corners, 2 ) );
	geometry.setAttribute( 'seed', new THREE.BufferAttribute( seeds, 4 ) );
	geometry.setIndex( new THREE.BufferAttribute( index, 1 ) );

	const flow = uniform( new THREE.Vector3().fromArray( current ) );
	const corner = attribute( 'corner', 'vec2' );
	const seed = attribute( 'seed', 'vec4' );

	const material = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false } );
	material.name = 'Particles';
	material.fog = true;

	material.positionNode = Fn( () => {

		const wobble = vec3(
			sin( gameTime.mul( 0.31 ).add( seed.w.mul( 40 ) ) ),
			sin( gameTime.mul( 0.23 ).add( seed.x.mul( 30 ) ) ),
			sin( gameTime.mul( 0.27 ).add( seed.y.mul( 50 ) ) )
		).mul( 0.15 );
		const base = seed.xyz.mul( box ).add( flow.mul( gameTime ) ).add( wobble );
		const rel = mod( base.sub( cameraPosition ), box ).sub( box / 2 );
		const center = cameraPosition.add( rel );
		const dir = normalize( rel );
		// Face tournée vers la caméra (droite = dir × haut ; l'ordre inverse donne une face arrière).
		const right = normalize( cross( dir, vec3( 0, 1, 0 ) ) );
		const up = cross( right, dir );
		const size = seed.w.mul( 0.022 ).add( 0.008 );
		return center.add( right.mul( corner.x ).add( up.mul( corner.y ) ).mul( size ) );

	} )();

	const lampDir = uniform( new THREE.Vector3( 0, 0, - 1 ) );
	material.colorNode = Fn( () => {

		const p = positionWorld;
		const depth = max( p.y.negate(), 0 );
		const ambient = downwelling( depth ).mul( water.skyLight ).mul( 0.22 );
		// Faisceau de la lampe : intensité / d² dans le cône, atténuée par l'eau.
		const toP = p.sub( lighting.lampPos );
		const dl = length( toP ).max( 0.2 );
		const cone = smoothstep( 0.9, 0.97, dot( toP.div( dl ), lampDir ) );
		const lamp = exp( water.extinction.negate().mul( dl ) ).mul( lighting.lampPower ).mul( cone ).div( dl.mul( dl ) ).mul( 0.05 );
		return ambient.add( lamp );

	} )();

	material.opacityNode = Fn( () => {

		const r = length( corner );
		const soft = pow( max( float( 1 ).sub( r ), 0 ), 1.5 );
		const d = distance( positionWorld, cameraPosition );
		return soft.mul( smoothstep( 0.25, 0.9, d ) ).mul( smoothstep( box / 2, box / 2 - 4, d ) ).mul( 0.85 );

	} )();

	const mesh = new THREE.Mesh( geometry, material );
	mesh.name = 'particles';
	mesh.frustumCulled = false;
	mesh.renderOrder = 20;

	const tmp = new THREE.Vector3();
	return {
		mesh, flow,
		update( camera ) {

			camera.getWorldDirection( tmp );
			lampDir.value.copy( tmp );

		}
	};

}
