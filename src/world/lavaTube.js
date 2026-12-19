// Tunnel de lave : tube rocheux à moitié enfoncé dans le fond, qu'on traverse à la nage.
// Paroi extérieure bosselée (une crête de roche vue du dehors), paroi intérieure sombre
// (pas d'ombres portées dans le moteur : l'intérieur est assombri par ses couleurs, et le fond
// sous le tunnel par le relief, voir heightfield.covered). Collision : anneaux de sphères
// logées dans l'épaisseur de la voûte.
// f : { points: [[x, z], …], radius, buried (part du rayon sous le fond, 0,35) }.

import * as THREE from 'three/webgpu';
import { attribute, float, mix } from 'three/tsl';
import { terrainMaterial } from './terrain.js';
import { shadedWaterFog } from '../ocean/waterMedium.js';

const INSIDE = [ 0.035, 0.032, 0.035 ];

export function lavaTube( f, seed, colliders, hf, roughen ) {

	const R = f.radius ?? 3, buried = f.buried ?? 0.35;
	const pts = f.points.map( ( [ x, z ] ) => new THREE.Vector3( x, hf.height( x, z ) + R * buried, z ) );
	const curve = new THREE.CatmullRomCurve3( pts, false, 'centripetal' );
	const len = curve.getLength();
	const segs = Math.ceil( len / 1.2 );

	// Extérieur : coque épaisse bosselée (roche volcanique sombre, voir roughen).
	const outer = roughen( new THREE.TubeGeometry( curve, segs, R + 0.9, 14, false ), seed, 0.7, f.color );
	// Intérieur : même tube vu de dedans, plus lisse, très sombre (lumière qui entre par les bouches).
	const innerG = roughen( new THREE.TubeGeometry( curve, segs, R, 14, false ), seed + 1, 0.35, INSIDE );
	const c = innerG.attributes.color, p = innerG.attributes.position;
	const day = new Float32Array( c.count );
	const tmp = new THREE.Vector3();
	for ( let i = 0; i < c.count; i ++ ) {

		// Roche nue et sombre (pas d'algues sans lumière), plus claire près des bouches où le jour entre.
		tmp.fromBufferAttribute( p, i );
		const dEnd = Math.min( tmp.distanceTo( pts[ 0 ] ), tmp.distanceTo( pts[ pts.length - 1 ] ) );
		const open = Math.max( 0, 1 - dEnd / 7 );
		const k = 1 + 2.5 * open;
		c.setXYZ( i, INSIDE[ 0 ] * k, INSIDE[ 1 ] * k, INSIDE[ 2 ] * k );
		day[ i ] = open;

	}

	innerG.setAttribute( 'daylight', new THREE.BufferAttribute( day, 1 ) );
	const innerMat = terrainMaterial().clone();
	innerMat.side = THREE.BackSide;
	// L'eau devant la paroi intérieure n'est pas éclairée par le jour (sauf près des bouches).
	innerMat.fog = false;
	innerMat.outputNode = shadedWaterFog( mix( float( 0.06 ), float( 1 ), attribute( 'daylight', 'float' ) ) );
	const group = new THREE.Group();
	group.add( new THREE.Mesh( outer, terrainMaterial() ), new THREE.Mesh( innerG, innerMat ) );

	// Collision : tous les 1,2 m, un demi-anneau de sphères dans l'épaisseur (au-dessus du fond).
	const P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
	const up = new THREE.Vector3( 0, 1, 0 );
	const rs = 0.9;
	for ( let i = 0; i <= segs; i ++ ) {

		curve.getPointAt( i / segs, P );
		curve.getTangentAt( i / segs, T );
		N.crossVectors( up, T ).normalize();   // horizontal, perpendiculaire à l'axe
		B.crossVectors( T, N ).normalize();    // « haut » de la section
		const steps = Math.ceil( Math.PI * ( R + rs ) * 1.3 / ( rs * 1.4 ) );
		for ( let k = 0; k <= steps; k ++ ) {

			const a = - 0.35 + ( Math.PI + 0.7 ) * k / steps;
			const cx = Math.cos( a ) * ( R + rs * 0.85 ), cy = Math.sin( a ) * ( R + rs * 0.85 );
			colliders.push( P.x + N.x * cx + B.x * cy, P.y + N.y * cx + B.y * cy, P.z + N.z * cx + B.z * cy, rs );

		}

	}

	return group;

}
