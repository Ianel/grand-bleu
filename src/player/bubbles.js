// Bulles d'expiration : réserve fixe d'instances (aucune allocation en jeu), montée,
// oscillation, grossissement selon la loi de Boyle, disparition à la surface.

import * as THREE from 'three/webgpu';
import { Fn, normalWorld, positionWorld, cameraPosition, normalize, dot, abs, float, pow, max, mix } from 'three/tsl';
import { water, downwelling } from '../ocean/waterMedium.js';
import { pressureBar } from './buoyancy.js';
import { createRng } from '../core/rng.js';

export function createBubbles( { max: MAX = 128, lighting } = {} ) {

	const geo = new THREE.IcosahedronGeometry( 1, 1 );
	const mat = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false } );
	mat.name = 'Bubbles';
	mat.fog = true;
	const rim = Fn( () => {

		const V = normalize( positionWorld.sub( cameraPosition ) );
		return pow( float( 1 ).sub( abs( dot( normalWorld, V ) ) ), 2 );

	} );
	mat.colorNode = Fn( () => {

		const depth = max( positionWorld.y.negate(), 0 );
		const light = downwelling( depth ).mul( water.skyLight ).mul( 0.9 ).add( lighting.lampPower.mul( 0.02 ) );
		// Reflet argenté sur le bord (réflexion totale à l'interface eau/air).
		return light.mul( mix( float( 0.25 ), float( 1.6 ), rim() ) );

	} )();
	mat.opacityNode = Fn( () => mix( float( 0.08 ), float( 0.85 ), rim() ) )();

	const mesh = new THREE.InstancedMesh( geo, mat, MAX );
	mesh.name = 'bubbles';
	mesh.frustumCulled = false;
	mesh.instanceMatrix.setUsage( THREE.DynamicDrawUsage );
	mesh.count = 0;

	const px = new Float32Array( MAX ), py = new Float32Array( MAX ), pz = new Float32Array( MAX );
	const r0 = new Float32Array( MAX ), p0 = new Float32Array( MAX ), age = new Float32Array( MAX ), seed = new Float32Array( MAX );
	let alive = 0;
	const rng = createRng( 5 );
	let pending = 0;      // bulles restant à émettre dans la bouffée en cours
	let emitRate = 0;
	let emitAcc = 0;
	const origin = new THREE.Vector3();
	const right = new THREE.Vector3( 1, 0, 0 );

	function spawn() {

		if ( alive >= MAX ) return;
		const i = alive ++;
		// Sortie du détendeur : sous le menton, vers les côtés du masque.
		const side = rng() < 0.5 ? - 1 : 1;
		const off = side * ( 0.08 + rng() * 0.1 );
		px[ i ] = origin.x + right.x * off + ( rng() - 0.5 ) * 0.05;
		py[ i ] = origin.y + rng() * 0.05;
		pz[ i ] = origin.z + right.z * off + ( rng() - 0.5 ) * 0.05;
		const big = rng() < 0.2;
		r0[ i ] = big ? 0.008 + rng() * 0.012 : 0.0025 + rng() * 0.004;
		p0[ i ] = pressureBar( - py[ i ] );
		age[ i ] = 0;
		seed[ i ] = rng() * 100;

	}

	function kill( i ) {

		alive --;
		px[ i ] = px[ alive ]; py[ i ] = py[ alive ]; pz[ i ] = pz[ alive ];
		r0[ i ] = r0[ alive ]; p0[ i ] = p0[ alive ]; age[ i ] = age[ alive ]; seed[ i ] = seed[ alive ];

	}

	return {
		mesh,
		/** Bouffée d'expiration : n bulles réparties sur la durée. */
		exhale( n, duration ) {

			pending = n;
			emitRate = n / Math.max( 0.2, duration * 0.7 );

		},
		update( dt, headPos, headRight ) {

			// L'origine suit la tête (sous le masque, légèrement en arrière).
			origin.copy( headPos ).y -= 0.14;
			right.copy( headRight );
			if ( pending > 0 ) {

				emitAcc += emitRate * dt;
				while ( emitAcc >= 1 && pending > 0 ) { spawn(); emitAcc -= 1; pending --; }

			}

			const arr = mesh.instanceMatrix.array;
			for ( let i = 0; i < alive; i ++ ) {

				age[ i ] += dt;
				const r = r0[ i ] * Math.cbrt( p0[ i ] / pressureBar( - py[ i ] ) );
				// Vitesse de montée : petites bulles lentes, grosses plus rapides (plafonnée).
				const v = Math.min( 0.9, 0.18 + r * 40 );
				py[ i ] += v * dt;
				const w = Math.sin( age[ i ] * ( 6 + seed[ i ] % 5 ) + seed[ i ] ) * ( 0.02 + r * 2 );
				px[ i ] += w * dt;
				pz[ i ] += Math.cos( age[ i ] * 5 + seed[ i ] ) * ( 0.015 + r ) * dt;
				if ( py[ i ] > - 0.03 || age[ i ] > 30 ) { kill( i ); i --; continue; }
				const o = i * 16;
				// Bulles aplaties (forme de lentille) quand elles grossissent.
				const flat = r > 0.006 ? 0.7 : 1;
				arr[ o ] = r; arr[ o + 1 ] = 0; arr[ o + 2 ] = 0; arr[ o + 3 ] = 0;
				arr[ o + 4 ] = 0; arr[ o + 5 ] = r * flat; arr[ o + 6 ] = 0; arr[ o + 7 ] = 0;
				arr[ o + 8 ] = 0; arr[ o + 9 ] = 0; arr[ o + 10 ] = r; arr[ o + 11 ] = 0;
				arr[ o + 12 ] = px[ i ]; arr[ o + 13 ] = py[ i ]; arr[ o + 14 ] = pz[ i ]; arr[ o + 15 ] = 1;

			}

			mesh.count = alive;
			mesh.instanceMatrix.needsUpdate = true;

		}
	};

}
