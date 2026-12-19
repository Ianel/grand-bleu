// Flore complémentaire procédurale : coraux mous, anémones, bénitiers, herbiers.
// Mêmes conventions que coralGeometry.js : base en y = 0, hauteur ≈ 1 au plus,
// couleur par sommet = nuance, couleur de l'espèce = couleur d'instance. low : version allégée.

import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';

const UP = new THREE.Vector3( 0, 1, 0 );

function finish( parts, shadeFn ) {

	const list = parts.map( ( g ) => {

		g.deleteAttribute( 'uv' );
		return g.index ? g.toNonIndexed() : g;

	} );
	const g = mergeGeometries( list );
	g.computeVertexNormals();
	const p = g.attributes.position;
	const c = new Float32Array( p.count * 3 );
	for ( let i = 0; i < p.count; i ++ ) {

		const v = shadeFn( p.getX( i ), p.getY( i ), p.getZ( i ) );
		c[ i * 3 ] = v; c[ i * 3 + 1 ] = v; c[ i * 3 + 2 ] = v;

	}

	g.setAttribute( 'color', new THREE.BufferAttribute( c, 3 ) );
	return g;

}

// Cône ou tube orienté de a vers b.
function tube( a, b, r0, r1, radial ) {

	const d = new THREE.Vector3().subVectors( b, a );
	const len = d.length();
	const g = new THREE.CylinderGeometry( r1, r0, len, radial, 1, r1 > 0 );
	g.translate( 0, len / 2, 0 );
	g.applyQuaternion( new THREE.Quaternion().setFromUnitVectors( UP, d.normalize() ) );
	g.translate( a.x, a.y, a.z );
	return g;

}

/** Corail cuir (Sarcophyton) : pied épais, chapeau plissé. Affiché double face. */
export function leatherCoral( seed, low = false ) {

	const rng = createRng( seed );
	const stalk = new THREE.CylinderGeometry( 0.16, 0.2, 0.32, low ? 5 : 9, 1, true );
	stalk.translate( 0, 0.16, 0 );
	// Chapeau : disque polaire dont le bord ondule (plis).
	const cap = new THREE.CircleGeometry( 0.5, low ? 14 : 28, 0, Math.PI * 2 );
	cap.rotateX( - Math.PI / 2 );
	const folds = 5 + Math.floor( rng() * 4 ), ph = rng() * 6;
	const p = cap.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), z = p.getZ( i );
		const r = Math.hypot( x, z ) / 0.5, a = Math.atan2( z, x );
		const y = 0.32 + r * r * ( 0.1 * Math.sin( a * folds + ph ) + 0.06 ) - ( 1 - r ) * 0.02;
		p.setXYZ( i, x * ( 1 + 0.12 * Math.sin( a * 3 + ph ) ), y, z );

	}

	return finish( [ stalk, cap ], ( x, y, z ) => ( y > 0.3 ? 0.8 + Math.hypot( x, z ) * 0.4 : 0.6 ) );

}

/** Corail mou arborescent (Dendronephthya) : tronc translucide, bouquets de polypes. */
export function treeSoftCoral( seed, low = false ) {

	const rng = createRng( seed );
	const parts = [];
	function grow( a, dir, len, r, level ) {

		const b = a.clone().addScaledVector( dir, len );
		parts.push( tube( a, b, r, r * 0.7, 3 ) );
		if ( level === 0 ) {

			const tuft = new THREE.OctahedronGeometry( r * 2.6 + 0.035, 0 );
			tuft.translate( b.x, b.y, b.z );
			parts.push( tuft );
			return;

		}

		const kids = 2 + ( level === 3 && rng() < 0.5 ? 1 : 0 );
		for ( let k = 0; k < kids; k ++ ) {

			const d = dir.clone();
			d.x += ( rng() - 0.5 ) * 1.1; d.z += ( rng() - 0.5 ) * 1.1; d.y += 0.3;
			grow( b, d.normalize(), len * 0.72, r * 0.7, level - 1 );

		}

	}

	if ( low ) grow( new THREE.Vector3(), UP.clone(), 0.42, 0.08, 2 );
	else grow( new THREE.Vector3(), UP.clone(), 0.32, 0.07, 3 );
	return finish( parts, ( x, y ) => 0.7 + Math.min( y, 1 ) * 0.5 );

}

/** Anémone de mer (Heteractis magnifica) : colonne et couronne de tentacules. */
export function anemone( seed, low = false ) {

	const rng = createRng( seed );
	const column = new THREE.CylinderGeometry( 0.26, 0.2, 0.14, 12, 1, true );
	column.translate( 0, 0.07, 0 );
	const disk = new THREE.CircleGeometry( 0.26, 12 );
	disk.rotateX( - Math.PI / 2 );
	disk.translate( 0, 0.14, 0 );
	const parts = [ column, disk ];
	const n = low ? 18 : 70;
	for ( let i = 0; i < n; i ++ ) {

		// Répartition en tournesol sur le disque oral, tentacules penchés vers l'extérieur.
		const r = 0.27 * Math.sqrt( ( i + 0.5 ) / n ), a = i * 2.39996;
		const base = new THREE.Vector3( Math.cos( a ) * r, 0.13, Math.sin( a ) * r );
		const out = r / 0.27;
		const tip = base.clone().add( new THREE.Vector3( Math.cos( a ) * out * 0.12, 0.13 + rng() * 0.05, Math.sin( a ) * out * 0.12 ) );
		parts.push( tube( base, tip, 0.018, 0.008, 3 ) );

	}

	return finish( parts, ( x, y ) => ( y < 0.135 ? 0.55 : 0.75 + ( y - 0.13 ) * 3 ) );

}

/** Bénitier (Tridacna) : deux valves ondulées, manteau coloré entre elles. */
export function giantClam( seed, low = false ) {

	const rng = createRng( seed );
	const parts = [];
	for ( const side of [ - 1, 1 ] ) {

		const v = new THREE.SphereGeometry( 0.5, low ? 8 : 14, low ? 3 : 6, 0, Math.PI * 2, 0, Math.PI / 2 );
		const p = v.attributes.position;
		for ( let i = 0; i < p.count; i ++ ) {

			const x = p.getX( i ), y = p.getY( i ), z = p.getZ( i );
			const a = Math.atan2( z, x );
			p.setXYZ( i, x * 0.85, y * 0.55 * ( 1 + 0.08 * Math.sin( a * 10 ) ), z * 0.5 );

		}

		v.rotateZ( side * Math.PI / 2 * 0.86 );
		v.translate( side * 0.03, 0.02, 0 );
		parts.push( v );

	}

	// Manteau : ruban ondulé au sommet.
	const mantle = new THREE.PlaneGeometry( 0.82, 0.16, low ? 6 : 16, 1 );
	mantle.rotateX( - Math.PI / 2 );
	const p = mantle.attributes.position;
	const ph = rng() * 6;
	for ( let i = 0; i < p.count; i ++ ) {

		const x = p.getX( i ), z = p.getZ( i );
		p.setXYZ( i, x, 0.42 + Math.sin( x * 22 + ph ) * 0.025, z + Math.sin( x * 14 ) * 0.03 );

	}

	parts.push( mantle );
	// Valves sombres (la couleur d'instance est celle du manteau).
	return finish( parts, ( x, y ) => ( y > 0.39 ? 1.25 : 0.32 ) );

}

/** Touffe d'herbier ou d'algues : lames fines, à afficher double face. */
export function seagrass( seed, low = false ) {

	const rng = createRng( seed );
	const parts = [];
	const n = low ? 7 : 14;
	for ( let i = 0; i < n; i ++ ) {

		const h = 0.45 + rng() * 0.55;
		const blade = new THREE.PlaneGeometry( 0.03, h, 1, 4 );
		blade.translate( 0, h / 2, 0 );
		const lean = ( rng() - 0.3 ) * 0.5;
		const p = blade.attributes.position;
		for ( let k = 0; k < p.count; k ++ ) {

			const y = p.getY( k );
			p.setZ( k, lean * y * y );

		}

		blade.rotateY( rng() * Math.PI * 2 );
		blade.translate( ( rng() - 0.5 ) * 0.4, 0, ( rng() - 0.5 ) * 0.4 );
		parts.push( blade );

	}

	return finish( parts, ( x, y ) => 0.55 + y * 0.6 );

}

/** Éponges-tubes : touffe de 3 à 6 tubes creux, légèrement évasés. Affichée double face. */
export function tubeSponge( seed, low = false ) {

	const rng = createRng( seed );
	const parts = [];
	const n = low ? 3 : 3 + Math.floor( rng() * 4 );
	for ( let i = 0; i < n; i ++ ) {

		const a = rng() * Math.PI * 2, r = i === 0 ? 0 : 0.06 + rng() * 0.08;
		const base = new THREE.Vector3( Math.cos( a ) * r, 0, Math.sin( a ) * r );
		const h = 0.45 + rng() * 0.55;
		const top = base.clone().add( new THREE.Vector3( Math.cos( a ) * 0.12 * rng(), h, Math.sin( a ) * 0.12 * rng() ) );
		const r0 = 0.045 + rng() * 0.025;
		const g = new THREE.CylinderGeometry( r0 * 1.35, r0, h, low ? 6 : 10, low ? 1 : 3, true );
		g.translate( 0, h / 2, 0 );
		g.applyQuaternion( new THREE.Quaternion().setFromUnitVectors( UP, top.clone().sub( base ).normalize() ) );
		g.translate( base.x, base.y, base.z );
		parts.push( g );

	}

	// Plus sombre au fond des tubes (vers la base) qu'à leur lèvre.
	return finish( parts, ( x, y ) => 0.55 + Math.min( 1, y ) * 0.45 );

}

export const FLORA_BUILDERS = {
	leather: leatherCoral, softTree: treeSoftCoral, anemone, clam: giantClam, seagrass, tube: tubeSponge
};
