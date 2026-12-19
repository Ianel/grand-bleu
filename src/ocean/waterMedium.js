// Milieu aquatique en TSL : absorption spectrale par canal (Beer-Lambert) et diffusion.
// Modèle et justification : voir absorption.js (même équations, version JavaScript testée).
//
// Répartition du trajet « profondeur + distance » :
//   - surface → point : dans le colorNode des lumières soleil et ambiante (sunLightColor, ambientLightColor) ;
//   - point → caméra  : dans scene.fogNode (waterFog), appliqué à tous les matériaux ayant fog = true.
// La lampe ne subit que son propre trajet (lampe → point) puis le trajet point → caméra.

import * as THREE from 'three/webgpu';
import {
	Fn, uniform, vec3, vec4, float, exp, max, min, mix, clamp, smoothstep, pow, dot, normalize,
	distance, abs, select, output, positionWorld, cameraPosition, normalWorldGeometry
} from 'three/tsl';
import { waterOptics } from './absorption.js';

/** Uniformes partagés par tous les shaders de l'eau. Modifiés par applyWorld / setTimeOfDay. */
export const water = {
	absorption: uniform( new THREE.Vector3( 0.35, 0.07, 0.03 ) ),
	extinction: uniform( new THREE.Vector3( 0.44, 0.16, 0.12 ) ),
	albedo: uniform( new THREE.Vector3( 0.2, 0.55, 0.75 ) ),
	sunColor: uniform( new THREE.Color( 1, 0.97, 0.9 ) ),      // couleur × intensité
	sunDir: uniform( new THREE.Vector3( 0, 1, 0 ) ),           // vers le soleil (air)
	refrDir: uniform( new THREE.Vector3( 0, - 1, 0 ) ),        // trajet du soleil sous l'eau (vers le bas)
	ambient: uniform( 1 ),                                     // éclairement diffus du ciel
	skyZenith: uniform( new THREE.Color( 0.22, 0.42, 0.85 ) ),
	skyHorizon: uniform( new THREE.Color( 0.72, 0.84, 0.95 ) ),
	skyLight: uniform( 1 ),                                    // luminance de la diffusion
	causticStrength: uniform( 1 ),
	// Plongeur sous une voûte (tunnel) : l'eau proche n'est pas éclairée, sa diffusion s'éteint.
	enclosed: uniform( 0 )
};

const IOR_WATER = 1.333;

/** Applique les réglages d'eau d'un monde. */
export function applyWorldWater( cfg ) {

	const o = waterOptics( cfg );
	const t = cfg.scatterTint || [ 1, 1, 1 ];
	water.absorption.value.fromArray( o.absorption );
	water.extinction.value.fromArray( o.extinction );
	water.albedo.value.set( o.albedo[ 0 ] * t[ 0 ], o.albedo[ 1 ] * t[ 1 ], o.albedo[ 2 ] * t[ 2 ] );
	return o;

}

/** Règle soleil et ciel selon l'heure (configuration light.day/dusk/night du monde). */
export function setTimeOfDay( lightCfg, key ) {

	const L = lightCfg[ key ];
	const el = THREE.MathUtils.degToRad( L.elevation );
	const az = THREE.MathUtils.degToRad( L.azimuth );
	const dir = water.sunDir.value.set( Math.cos( el ) * Math.sin( az ), Math.sin( el ), Math.cos( el ) * Math.cos( az ) ).normalize();
	// Réfraction (loi de Snell) du rayon solaire en entrant dans l'eau.
	const sinT = Math.cos( el ) / IOR_WATER;
	const cosT = Math.sqrt( 1 - sinT * sinT );
	const h = Math.hypot( dir.x, dir.z ) || 1;
	water.refrDir.value.set( - dir.x / h * sinT, - cosT, - dir.z / h * sinT ).normalize();
	water.sunColor.value.setRGB( L.sun[ 0 ], L.sun[ 1 ], L.sun[ 2 ] ).multiplyScalar( L.sunIntensity );
	water.ambient.value = L.ambient;
	water.skyLight.value = L.sunIntensity * 0.32 + L.ambient * 0.7;
	if ( key === 'day' ) {

		water.skyZenith.value.setRGB( 0.18, 0.38, 0.82 );
		water.skyHorizon.value.setRGB( 0.7, 0.82, 0.94 );

	} else if ( key === 'dusk' ) {

		water.skyZenith.value.setRGB( 0.16, 0.2, 0.45 );
		water.skyHorizon.value.setRGB( 0.95, 0.55, 0.3 );

	} else {

		water.skyZenith.value.setRGB( 0.004, 0.006, 0.016 );
		water.skyHorizon.value.setRGB( 0.012, 0.016, 0.03 );

	}

	return L;

}

/** Transmission de la lumière descendante jusqu'à une profondeur (par canal). */
export const downwelling = Fn( ( [ depth ] ) => {

	return exp( water.absorption.negate().mul( max( depth, 0 ) ) );

} );

/**
 * Luminance de l'eau à l'infini (couleur du « grand bleu ») vue depuis une profondeur,
 * dans une direction de vue (composante verticale dirY) : plus claire vers le haut.
 */
export const inscatter = Fn( ( [ depth, dirY ] ) => {

	const angular = mix( float( 0.28 ), float( 1.35 ), pow( smoothstep( - 1, 1, dirY ), 1.6 ) );
	return water.albedo.mul( downwelling( depth ) ).mul( water.skyLight ).mul( angular ).mul( 0.42 );

} );

/** Luminance du ciel dans une direction (au-dessus de l'eau). */
export const skyRadiance = Fn( ( [ dir ] ) => {

	const up = clamp( dir.y, 0, 1 );
	const base = mix( water.skyHorizon, water.skyZenith, pow( up, 0.45 ) );
	const s = max( dot( dir, water.sunDir ), 0 );
	const sun = water.sunColor.mul( pow( s, 350 ).mul( 12 ).add( pow( s, 12 ).mul( 0.25 ) ) );
	const sky = base.mul( water.skyLight ).mul( 1.1 ).add( sun );
	// Sous l'horizon : la mer vue de loin.
	const sea = water.skyHorizon.mul( vec3( 0.06, 0.14, 0.2 ) ).mul( water.skyLight );
	return mix( sea, sky, smoothstep( - 0.02, 0.02, dir.y ) );

} );

/**
 * Nœud de brouillard aquatique (scene.fogNode) : absorption + diffusion sur le trajet
 * point → caméra, limité à la partie immergée du segment. light : part de la lumière du jour
 * qui éclaire l'eau devant l'objet (1 en eau libre, faible au fond d'un tunnel).
 */
const makeFog = ( light ) => Fn( () => {

	const p = positionWorld;
	const cam = cameraPosition;
	const d = distance( cam, p ).max( 1e-4 );
	const camDepth = max( cam.y.negate(), 0 );
	const pDepth = max( p.y.negate(), 0 );
	// Fraction immergée du segment caméra → point.
	const frac = clamp( camDepth.add( pDepth ).div( max( abs( cam.y.sub( p.y ) ), 1e-3 ) ), 0, 1 );
	const dw = d.mul( frac );
	const T = exp( water.extinction.negate().mul( dw ) );
	const dirY = p.y.sub( cam.y ).div( d );
	const depthEff = max( camDepth.sub( dirY.mul( min( dw, 12 ) ).mul( 0.5 ) ), 0 );
	// Sous une voûte, l'eau proche du plongeur est dans l'ombre ; la lumière des bouches reste visible.
	const lit = light.mul( float( 1 ).sub( water.enclosed.mul( exp( d.mul( - 0.12 ) ) ) ) );
	const Linf = inscatter( depthEff, dirY ).mul( lit );
	// Adaptation de l'œil (constance des couleurs) : le plongeur perçoit un peu plus de rouge
	// que la physique n'en laisse passer. Gain plafonné pour qu'à 30 m tout reste bleu.
	const adapt = clamp( pow( downwelling( camDepth ), vec3( - 0.25 ) ), vec3( 1 ), vec3( 1.8, 1.12, 1 ) );
	const col = output.rgb.mul( adapt ).mul( T ).add( Linf.mul( T.oneMinus() ) );
	// Brume légère dans l'air (côte lointaine).
	const airF = float( 1 ).sub( exp( d.sub( dw ).mul( - 0.0004 ) ) );
	return vec4( mix( col, water.skyHorizon.mul( water.skyLight ), airF.mul( 0.8 ) ), output.a );

} );

export const waterFog = makeFog( float( 1 ) );

/**
 * Eau d'un matériau dans l'ombre (paroi intérieure d'un tunnel) : material.fog = false et
 * material.outputNode = shadedWaterFog( lumière ), lumière entre 0 et 1 par fragment.
 */
export const shadedWaterFog = ( light ) => makeFog( light )();

/** Fond de scène : grand bleu sous l'eau, ciel au-dessus. */
export const waterBackground = Fn( () => {

	const dir = normalize( normalWorldGeometry );
	const camDepth = max( cameraPosition.y.negate(), 0 );
	const under = inscatter( max( camDepth.sub( dir.y.mul( 8 ) ), 0 ), dir.y );
	return select( cameraPosition.y.lessThan( 0 ), under, skyRadiance( dir ) );

} );

/** Installe l'eau sur la scène. */
export function installWater( scene ) {

	scene.fogNode = waterFog();
	scene.backgroundNode = waterBackground();

}
