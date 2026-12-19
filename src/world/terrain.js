// Maillage du relief à partir du champ de hauteur (couleurs par sommet : sable, récif, paroi).

import * as THREE from 'three/webgpu';
import { Fn, vertexColor, positionWorld, normalWorld, texture, smoothstep, sin, mix, vec2, vec3 } from 'three/tsl';
import { getNoiseTexture } from './noiseTexture.js';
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
	const noiseTex = getNoiseTexture();
	material.colorNode = Fn( () => {

		const p = positionWorld;
		// Bruit projeté : sol (xz) et parois (horizontale ≈ x + z, verticale y), mélangés selon la pente.
		const top = texture( noiseTex, p.xz.mul( 1 / 22 ) );
		const side = texture( noiseTex, vec2( p.x.add( p.z ), p.y ).mul( 1 / 22 ) );
		const n = mix( side, top, smoothstep( 0.3, 0.75, normalWorld.y ) );
		// Détail fin (sans texture d'image) : grain, variations, rides de sable.
		const grain = n.a.sub( 0.5 ).mul( 0.4 ).add( n.g.sub( 0.5 ).mul( 0.3 ) ).add( 1 );
		const ripples = sin( p.x.mul( 3.1 ).add( p.z.mul( 1.3 ) ).add( n.r.mul( 9 ) ) ).mul( 0.05 );
		const c = vertexColor();
		const sandy = smoothstep( 0.35, 0.55, c.r );
		const base = c.mul( grain.add( ripples.mul( sandy ) ) );
		// Organismes encroûtants (éponges, algues calcaires) sur les surfaces pentues :
		// la lampe y révèle des taches rouges, orange et violettes.
		const steep = smoothstep( 0.75, 0.35, normalWorld.y ).mul( sandy.oneMinus() );
		const encrust = mix( mix( vec3( 0.4, 0.09, 0.08 ), vec3( 0.48, 0.17, 0.05 ), smoothstep( 0.4, 0.6, n.b ) ), vec3( 0.28, 0.1, 0.3 ), smoothstep( 0.62, 0.75, n.b ) );
		// Taches de 0,3 à 1 m (canal A), regroupées en zones (canal G).
		const patch = smoothstep( 0.52, 0.66, n.a ).mul( smoothstep( 0.35, 0.55, n.g ) ).mul( steep );
		return mix( base, encrust.mul( grain ), patch.mul( 0.75 ) );

	} )();

	const mesh = new THREE.Mesh( geometry, material );
	mesh.name = 'terrain';
	return mesh;

}
