// Matériau du relief : détail procédural (texture de bruit), rides de sable, organismes encroûtants.

import * as THREE from 'three/webgpu';
import { Fn, vertexColor, positionWorld, normalWorld, texture, smoothstep, sin, mix, vec2, vec3 } from 'three/tsl';
import { getNoiseTexture } from './noiseTexture.js';

let shared = null;

/** Matériau du relief (partagé par toutes les zones). Couleurs de base par sommet (terrainMesh.js). */
export function terrainMaterial() {

	if ( shared ) return shared;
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

	shared = material;
	return material;

}
