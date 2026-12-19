// Surface de la mer : vagues (même somme de sinusoïdes en JS et en TSL), fenêtre de Snell
// et réflexion interne totale vues du dessous, reflet du ciel vu du dessus.

import * as THREE from 'three/webgpu';
import {
	Fn, uniform, vec3, float, sin, cos, normalize, dot, mix, max, pow, smoothstep, refract, reflect,
	length, select, positionLocal, positionWorld, cameraPosition, clamp, abs
} from 'three/tsl';
import { gameTime } from '../core/loop.js';
import { water, skyRadiance, inscatter } from './waterMedium.js';

const G = 9.81;
// [direction (degrés), longueur d'onde (m), amplitude relative]
const WAVES = [ [ 20, 11, 1 ], [ - 35, 6.3, 0.45 ], [ 75, 3.7, 0.18 ], [ 150, 2.1, 0.07 ] ];
const RIPPLES = [ [ 60, 0.9, 0.022 ], [ - 80, 0.6, 0.014 ], [ 5, 0.45, 0.009 ] ];

function prepare( list ) {

	return list.map( ( [ deg, L, a ] ) => {

		const r = THREE.MathUtils.degToRad( deg );
		const k = 2 * Math.PI / L;
		return { dx: Math.cos( r ), dz: Math.sin( r ), k, w: Math.sqrt( G * k ), a };

	} );

}

const WAVE_DATA = prepare( WAVES );
const RIPPLE_DATA = prepare( RIPPLES );

/** Hauteur des vagues en JS (bateau, joueur en surface). */
export function waveHeight( x, z, t, amplitude ) {

	let h = 0;
	for ( const w of WAVE_DATA ) h += w.a * Math.sin( w.k * ( w.dx * x + w.dz * z ) - w.w * t );
	return h * amplitude * 0.5;

}

export function createSurface( { amplitude = 0.35, size = 320, segments = 128 } = {} ) {

	const amp = uniform( amplitude * 0.5 );
	const offset = uniform( new THREE.Vector2() );

	// Hauteur (vertex) : grandes vagues seulement.
	const heightAt = Fn( ( [ xz ] ) => {

		let h = float( 0 );
		for ( const w of WAVE_DATA ) {

			h = h.add( sin( xz.x.mul( w.dx * w.k ).add( xz.y.mul( w.dz * w.k ) ).sub( gameTime.mul( w.w ) ) ).mul( w.a ) );

		}

		return h.mul( amp );

	} );

	// Normale (fragment) : dérivées analytiques des vagues + rides.
	// fade : 1 près de la caméra, 0 au loin (les détails fins s'effacent au lieu de créneler).
	const normalAt = Fn( ( [ xz, fade ] ) => {

		let gx = float( 0 ), gz = float( 0 );
		for ( const w of WAVE_DATA ) {

			// Les vagues courtes s'effacent plus tôt avec la distance que les longues.
			const f = w.k > 2 ? fade : mix( float( 0.35 ), float( 1 ), fade );
			const c = cos( xz.x.mul( w.dx * w.k ).add( xz.y.mul( w.dz * w.k ) ).sub( gameTime.mul( w.w ) ) ).mul( w.a * w.k ).mul( f );
			gx = gx.add( c.mul( w.dx ).mul( amp ) );
			gz = gz.add( c.mul( w.dz ).mul( amp ) );

		}

		for ( const w of RIPPLE_DATA ) {

			const c = cos( xz.x.mul( w.dx * w.k ).add( xz.y.mul( w.dz * w.k ) ).sub( gameTime.mul( w.w ) ) ).mul( w.a * w.k * 0.5 ).mul( fade.mul( fade ) );
			gx = gx.add( c.mul( w.dx ) );
			gz = gz.add( c.mul( w.dz ) );

		}

		return normalize( vec3( gx.negate(), 1, gz.negate() ) );

	} );

	const geometry = new THREE.PlaneGeometry( size, size, segments, segments );
	geometry.rotateX( - Math.PI / 2 );

	function makeMaterial( near ) {

		const material = new THREE.MeshBasicNodeMaterial( { side: THREE.DoubleSide, transparent: true } );
		material.name = near ? 'Surface' : 'SurfaceFar';
		material.fog = true;
		if ( near ) {

			material.positionNode = Fn( () => {

				const xz = positionLocal.xz.add( offset );
				return vec3( positionLocal.x, heightAt( xz ), positionLocal.z );

			} )();
			material.maskNode = length( positionWorld.xz.sub( cameraPosition.xz ) ).lessThan( size * 0.5 - 10 );

		} else {

			// Anneau lointain plat : ne dessine que là où le maillage détaillé s'arrête.
			material.maskNode = length( positionWorld.xz.sub( cameraPosition.xz ) ).greaterThan( size * 0.5 - 12 );

		}

		material.colorNode = Fn( () => {

			const p = positionWorld;
			const V = normalize( p.sub( cameraPosition ) );
			const fade = smoothstep( 70, 6, length( p.sub( cameraPosition ) ) );
			const N = normalAt( p.xz, fade );
			const camDepth = max( cameraPosition.y.negate(), 0 );

			// --- Vu du dessous ---
			// Rayon réfracté vers l'air (nul en cas de réflexion interne totale).
			const T = refract( V, N.negate(), 1.333 );
			// Transition douce fenêtre / réflexion totale (k = 1 − n²·sin²θ, nul à l'angle critique).
			// Au loin, la limite de la fenêtre suit la normale moyenne : bord net au lieu de taches.
			const Nw = normalize( mix( vec3( 0, 1, 0 ), N, smoothstep( 14, 3, length( p.sub( cameraPosition ) ) ) ) );
			const cosV = clamp( dot( V, Nw ), 0, 1 );
			const k = float( 1 ).sub( float( 1.333 * 1.333 ).mul( float( 1 ).sub( cosV.mul( cosV ) ) ) );
			const inWindow = smoothstep( - 0.02, 0.12, k );
			// Fresnel côté eau (Schlick, sur l'angle de transmission pour un bord de fenêtre doux).
			const cosT = clamp( dot( normalize( T.add( vec3( 0, 1e-4, 0 ) ) ), N ), 0, 1 );
			const F = mix( float( 0.02 ), float( 1 ), pow( float( 1 ).sub( cosT ), 5 ) );
			const sky = skyRadiance( normalize( T.add( vec3( 0, 1e-4, 0 ) ) ) );
			// Réflexion interne : on voit l'eau sous soi, sombre.
			const mirrored = inscatter( camDepth.add( 6 ), reflect( V, N.negate() ).y );
			const window = sky.mul( F.oneMinus() ).add( mirrored.mul( F ) );
			const below = mix( mirrored, window, inWindow );

			// --- Vu du dessus ---
			const R = reflect( V, N );
			const Fa = mix( float( 0.02 ), float( 1 ), pow( float( 1 ).sub( clamp( dot( V.negate(), N ), 0, 1 ) ), 5 ) );
			const body = inscatter( float( 3 ), float( - 1 ) ).mul( 0.9 );
			const above = mix( body, skyRadiance( normalize( vec3( R.x, abs( R.y ), R.z ) ) ), Fa );

			return select( cameraPosition.y.lessThan( 0 ), below, above );

		} )();

		material.opacityNode = Fn( () => {

			const V = normalize( positionWorld.sub( cameraPosition ) );
			const Fa = pow( float( 1 ).sub( clamp( V.y.negate(), 0, 1 ) ), 3 );
			return select( cameraPosition.y.lessThan( 0 ), float( 1 ), mix( float( 0.72 ), float( 1 ), Fa ) );

		} )();

		return material;

	}

	const material = makeMaterial( true );

	const mesh = new THREE.Mesh( geometry, material );
	mesh.name = 'seaSurface';
	mesh.frustumCulled = false;
	mesh.renderOrder = 10;
	const far = new THREE.Mesh( new THREE.PlaneGeometry( 6000, 6000, 1, 1 ).rotateX( - Math.PI / 2 ), makeMaterial( false ) );
	far.name = 'seaSurfaceFar';
	far.frustumCulled = false;
	far.renderOrder = 9;
	mesh.add( far );
	const step = size / segments;

	return {
		mesh,
		amplitude: amp,
		update( cameraWorldPos ) {

			// La surface suit le joueur par pas entiers de la grille (aucun glissement des vagues).
			const x = Math.round( cameraWorldPos.x / step ) * step;
			const z = Math.round( cameraWorldPos.z / step ) * step;
			mesh.position.set( x, 0, z );
			offset.value.set( x, z );

		}
	};

}
