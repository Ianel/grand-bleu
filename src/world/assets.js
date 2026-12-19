// Modèles externes : assets/manifest.json associe un type de flore (ou une espèce) à un fichier
// glTF optimisé dans assets/models/. Remplacer le provisoire procédural par un modèle ne touche
// donc pas au code. Un fichier absent ou illisible laisse le modèle procédural (jamais bloquant).
//
// Entrée de manifeste : "flora": { "massive": { "file": "models/x.glb", "height": 1, "color": [1,1,1] } }
//   height : hauteur après normalisation (la taille procédurale d'un type vaut environ 1 m) ;
//   color : teinte multipliée par la couleur d'instance (sinon COLOR_0 du modèle, sinon blanc).

import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { setFloraGeometry } from './flora.js';

const KEEP = [ 'position', 'normal', 'color' ];

/** Fusionne les maillages d'une scène glTF en une géométrie : pied en y = 0, centrée, hauteur donnée. */
export function sceneToGeometry( root, { height = 1, color = null } = {} ) {

	root.updateMatrixWorld( true );
	const parts = [];
	root.traverse( ( o ) => {

		if ( ! o.isMesh ) return;
		let g = o.geometry.clone().applyMatrix4( o.matrixWorld );
		if ( g.index ) g = g.toNonIndexed();
		if ( ! g.attributes.normal ) g.computeVertexNormals();
		const n = g.attributes.position.count;
		if ( ! g.attributes.color || color ) {

			const c = color || ( o.material?.color ? o.material.color.toArray() : [ 1, 1, 1 ] );
			const arr = new Float32Array( n * 3 );
			for ( let i = 0; i < n; i ++ ) arr.set( c, i * 3 );
			g.setAttribute( 'color', new THREE.BufferAttribute( arr, 3 ) );

		} else if ( g.attributes.color.itemSize === 4 || g.attributes.color.normalized ) {

			// Couleurs RGBA ou normalisées → RGB flottant (même format que le procédural).
			const src = g.attributes.color, arr = new Float32Array( n * 3 );
			for ( let i = 0; i < n; i ++ ) { arr[ i * 3 ] = src.getX( i ); arr[ i * 3 + 1 ] = src.getY( i ); arr[ i * 3 + 2 ] = src.getZ( i ); }
			g.setAttribute( 'color', new THREE.BufferAttribute( arr, 3 ) );

		}

		for ( const k of Object.keys( g.attributes ) ) if ( ! KEEP.includes( k ) ) g.deleteAttribute( k );
		g.morphAttributes = {};
		parts.push( g );

	} );

	if ( ! parts.length ) return null;
	const g = mergeGeometries( parts );
	g.computeBoundingBox();
	const b = g.boundingBox;
	const s = height / Math.max( 1e-6, b.max.y - b.min.y );
	g.translate( - ( b.min.x + b.max.x ) / 2, - b.min.y, - ( b.min.z + b.max.z ) / 2 );
	g.scale( s, s, s );
	g.computeBoundingSphere();
	return g;

}

/** Charge le manifeste et applique les modèles disponibles. Retourne la liste des types remplacés. */
export async function loadAssets( manifestUrl = 'assets/manifest.json', manifest = null ) {

	if ( ! manifest ) {

		try {

			const r = await fetch( manifestUrl );
			if ( ! r.ok ) return [];
			manifest = await r.json();

		} catch {

			return [];

		}

	}

	const base = new URL( manifestUrl, location.href );
	const loader = new GLTFLoader();
	const done = [];
	await Promise.all( Object.entries( manifest.flora || {} ).map( async ( [ type, entry ] ) => {

		try {

			const gltf = await loader.loadAsync( new URL( entry.file, base ).href );
			const g = sceneToGeometry( gltf.scene, entry );
			if ( g ) { setFloraGeometry( type, g ); done.push( type ); }

		} catch ( e ) {

			console.warn( `Modèle « ${type} » indisponible (${entry.file}) : modèle procédural conservé.`, e.message );

		}

	} ) );

	return done;

}
