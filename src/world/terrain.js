// Maillage du relief à partir du champ de hauteur (couleurs par sommet : sable, récif, paroi).

import * as THREE from 'three/webgpu';
import { Fn, vertexColor, positionWorld, normalWorld, mx_noise_float, smoothstep, sin, mix, vec3 } from 'three/tsl';
import { createSimplex2, fbm2 } from './noise.js';

const SAND = [ 0.62, 0.56, 0.44 ];
const REEF = [ 0.2, 0.18, 0.13 ];
const ALGAE = [ 0.17, 0.2, 0.11 ];
const CORALLINE = [ 0.36, 0.2, 0.24 ];
const WALL = [ 0.16, 0.14, 0.13 ];

export function buildTerrain( hf, cfg, seed ) {

	const { size, resolution } = cfg;
	const n = Math.round( size / resolution );
	const geometry = new THREE.PlaneGeometry( size, size, n, n );
	geometry.rotateX( - Math.PI / 2 );
	const pos = geometry.attributes.position;
	const colors = new Float32Array( pos.count * 3 );
	const nPatch = createSimplex2( seed + 51 );
	const nrm = [ 0, 0, 0 ];

	for ( let i = 0; i < pos.count; i ++ ) {

		const x = pos.getX( i ), z = pos.getZ( i );
		const y = hf.height( x, z );
		pos.setY( i, y );
		hf.normal( x, z, nrm );
		const sand = hf.sandiness( x, z );
		const steep = 1 - nrm[ 1 ];
		const patch = fbm2( nPatch, x * 0.08, z * 0.08, 3 );
		const c = [ 0, 0, 0 ];
		for ( let k = 0; k < 3; k ++ ) {

			// Récif : roche à algues gazonnantes, plaques d'algues calcaires roses ; paroi plus sombre.
			let reef = REEF[ k ] + ( ALGAE[ k ] - REEF[ k ] ) * Math.max( 0, patch );
			reef += ( CORALLINE[ k ] - reef ) * Math.max( 0, - patch - 0.2 ) * 1.5;
			reef += ( WALL[ k ] - reef ) * Math.min( 1, steep * 1.6 );
			c[ k ] = reef + ( SAND[ k ] - reef ) * sand * ( 1 - Math.min( 1, steep * 2 ) );

		}

		colors.set( c, i * 3 );

	}

	geometry.setAttribute( 'color', new THREE.BufferAttribute( colors, 3 ) );
	geometry.computeVertexNormals();
	geometry.computeBoundingSphere();

	const material = new THREE.MeshStandardNodeMaterial( { roughness: 0.95, metalness: 0 } );
	material.name = 'Terrain';
	material.colorNode = Fn( () => {

		const p = positionWorld;
		// Détail fin (sans texture) : grain, variations, rides de sable.
		const grain = mx_noise_float( p.mul( 1.7 ) ).mul( 0.18 ).add( mx_noise_float( p.mul( 0.35 ) ).mul( 0.14 ) ).add( 1 );
		const ripples = sin( p.x.mul( 3.1 ).add( p.z.mul( 1.3 ) ).add( mx_noise_float( p.mul( 0.5 ) ).mul( 3 ) ) ).mul( 0.05 );
		const c = vertexColor();
		const sandy = smoothstep( 0.35, 0.55, c.r );
		const base = c.mul( grain.add( ripples.mul( sandy ) ) );
		// Organismes encroûtants (éponges, algues calcaires) sur les surfaces pentues :
		// la lampe y révèle des taches rouges, orange et violettes.
		const steep = smoothstep( 0.75, 0.35, normalWorld.y ).mul( sandy.oneMinus() );
		const n1 = mx_noise_float( p.mul( 0.9 ) );
		const n2 = mx_noise_float( p.mul( 0.6 ).add( 17 ) );
		const encrust = mix( mix( vec3( 0.42, 0.1, 0.08 ), vec3( 0.5, 0.26, 0.06 ), smoothstep( - 0.2, 0.3, n2 ) ), vec3( 0.3, 0.12, 0.32 ), smoothstep( 0.25, 0.5, n2 ) );
		const patch = smoothstep( 0.05, 0.3, n1 ).mul( steep );
		return mix( base, encrust.mul( grain ), patch.mul( 0.85 ) );

	} )();

	const mesh = new THREE.Mesh( geometry, material );
	mesh.name = 'terrain';
	return mesh;

}
