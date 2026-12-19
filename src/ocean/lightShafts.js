// Rayons de lumière : géométrie additive légère (pas de ray marching plein écran).
// Chaque rayon est une bande orientée selon le soleil réfracté, tournée vers la caméra autour
// de son axe, recyclée autour du joueur sur le GPU.

import * as THREE from 'three/webgpu';
import {
	Fn, attribute, vec3, float, mod, normalize, cross, max, abs, smoothstep, sin, dot, pow, exp, distance, mix,
	positionWorld, cameraPosition
} from 'three/tsl';
import { createRng } from '../core/rng.js';
import { gameTime } from '../core/loop.js';
import { water, downwelling } from './waterMedium.js';

export function createLightShafts( { count = 14, area = 50, length = 32 } = {} ) {

	const rng = createRng( 17 );
	const SEG = 6; // subdivisions en longueur (dégradé régulier)
	const vPer = ( SEG + 1 ) * 2;
	const corners = new Float32Array( count * vPer * 2 );
	const seeds = new Float32Array( count * vPer * 4 );
	const index = [];
	for ( let i = 0; i < count; i ++ ) {

		const s = [ rng(), rng(), rng(), rng() ];
		for ( let j = 0; j <= SEG; j ++ ) {

			for ( let k = 0; k < 2; k ++ ) {

				const v = i * vPer + j * 2 + k;
				corners[ v * 2 ] = k * 2 - 1;
				corners[ v * 2 + 1 ] = j / SEG;
				seeds.set( s, v * 4 );

			}

			if ( j < SEG ) {

				const a = i * vPer + j * 2;
				index.push( a, a + 1, a + 3, a, a + 3, a + 2 );

			}

		}

	}

	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( count * vPer * 3 ), 3 ) );
	geometry.setAttribute( 'corner', new THREE.BufferAttribute( corners, 2 ) );
	geometry.setAttribute( 'seed', new THREE.BufferAttribute( seeds, 4 ) );
	geometry.setIndex( index );

	const corner = attribute( 'corner', 'vec2' );
	const seed = attribute( 'seed', 'vec4' );

	const material = new THREE.MeshBasicNodeMaterial( {
		transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
	} );
	material.name = 'LightShafts';
	material.fog = false; // l'atténuation est calculée ici (un ajout additif ne doit pas être « embrumé »)

	material.positionNode = Fn( () => {

		const axis = water.refrDir;
		// Les rayons dérivent lentement avec la houle de surface.
		const drift = vec3( sin( gameTime.mul( 0.05 ).add( seed.z.mul( 9 ) ) ), 0, sin( gameTime.mul( 0.04 ).add( seed.w.mul( 7 ) ) ) ).mul( 1.5 );
		const base = vec3( seed.x, 0, seed.y ).mul( area ).add( drift );
		const rel = mod( base.sub( vec3( cameraPosition.x, 0, cameraPosition.z ) ), area ).sub( area / 2 );
		const top = vec3( cameraPosition.x.add( rel.x ), 0, cameraPosition.z.add( rel.z ) );
		const point = top.add( axis.mul( corner.y.mul( length ) ) );
		const side = normalize( cross( axis, normalize( point.sub( cameraPosition ) ) ) );
		const width = seed.z.mul( 2.2 ).add( 0.5 );
		return point.add( side.mul( corner.x.mul( width ) ) );

	} )();

	material.colorNode = Fn( () => {

		const p = positionWorld;
		const depth = max( p.y.negate(), 0 );
		const d = distance( p, cameraPosition );
		const across = pow( float( 1 ).sub( abs( corner.x ) ), 2 );
		const along = smoothstep( 0, 0.06, corner.y ).mul( float( 1 ).sub( corner.y ) );
		// Scintillement lent (les vagues font apparaître et disparaître les rayons).
		const flicker = smoothstep( - 0.2, 1, sin( gameTime.mul( 0.45 ).add( seed.w.mul( 30 ) ) ).mul( sin( gameTime.mul( 0.21 ).add( seed.x.mul( 20 ) ) ) ) );
		// Diffusion vers l'avant : bien plus visibles en regardant vers le soleil.
		const V = normalize( p.sub( cameraPosition ) );
		const phase = mix( float( 0.25 ), float( 1.8 ), pow( max( dot( V, water.refrDir.negate() ), 0 ), 3 ) );
		const nearFade = smoothstep( 1.5, 6, d );
		const T = exp( water.extinction.negate().mul( d ) );
		const camFade = smoothstep( 24, 2, max( cameraPosition.y.negate(), 0 ) ).mul( smoothstep( 0, 0.5, cameraPosition.y.negate() ) );
		const intensity = across.mul( along ).mul( flicker ).mul( phase ).mul( nearFade ).mul( camFade ).mul( 0.03 );
		// Lumière solaire diffusée par l'eau (β gris) puis atténuée jusqu'à l'œil.
		return water.sunColor.mul( downwelling( depth ) ).mul( T ).mul( intensity );

	} )();

	const mesh = new THREE.Mesh( geometry, material );
	mesh.name = 'lightShafts';
	mesh.frustumCulled = false;
	mesh.renderOrder = 30;
	return { mesh };

}
