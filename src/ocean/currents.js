// Houle sous-marine (va-et-vient près de la surface, atténué avec la profondeur) et courant moyen.
// Même formule en JavaScript (joueur) et en TSL (coraux, algues).

import * as THREE from 'three/webgpu';
import { Fn, uniform, vec3, sin, exp, max, dot } from 'three/tsl';
import { gameTime } from '../core/loop.js';

export const surge = {
	dir: uniform( new THREE.Vector2( 0.94, 0.34 ) ),
	omega: uniform( 2 * Math.PI / 8.5 ),
	amp: uniform( 0.12 ),          // déplacement des coraux souples (m) en surface
	decay: uniform( 7 ),
	k: 0.12                        // nombre d'onde spatial (déphasage d'un endroit à l'autre)
};

const state = { strength: 14 };

export function applyWorldSurge( cfg ) {

	surge.omega.value = 2 * Math.PI / cfg.period;
	surge.decay.value = cfg.decayDepth;
	state.strength = cfg.strength;

}

/** Facteur de houle (-1 … 1) × atténuation, en un point. */
export function surgeAt( x, y, z, t ) {

	const d = surge.dir.value;
	const depth = Math.max( - y, 0 );
	return Math.sin( t * surge.omega.value - ( d.x * x + d.y * z ) * surge.k ) * Math.exp( - depth / surge.decay.value );

}

/** Force horizontale de houle sur le plongeur (N), écrite dans out (Vector3). */
export function surgeForce( x, y, z, t, out, scale = 1 ) {

	const s = surgeAt( x, y, z, t ) * state.strength * scale;
	const d = surge.dir.value;
	return out.set( d.x * s, s * 0.12, d.y * s );

}

/** Déplacement TSL d'un point de végétation souple (flex 0 à la base, 1 au sommet). */
export const swayOffset = Fn( ( [ p, flex ] ) => {

	const depth = max( p.y.negate(), 0 );
	const phase = gameTime.mul( surge.omega ).sub( dot( p.xz, surge.dir ).mul( surge.k ) );
	const s = sin( phase ).mul( exp( depth.negate().div( surge.decay ) ) ).mul( surge.amp ).mul( flex )
		// Petit frémissement permanent, même en profondeur (courant).
		.add( sin( gameTime.mul( 1.7 ).add( p.x.mul( 3.1 ) ).add( p.z.mul( 2.3 ) ) ).mul( 0.012 ).mul( flex ) );
	return vec3( surge.dir.x.mul( s ), 0, surge.dir.y.mul( s ) );

} );
