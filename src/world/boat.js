// Vue hors de l'eau : bateau de plongée (ancré, bercé par les vagues) et côte lointaine.

import * as THREE from 'three/webgpu';
import { waveHeight } from '../ocean/surface.js';

function hull() {

	// Coque : boîte effilée vers l'étrave (z+), fond en V.
	const g = new THREE.BoxGeometry( 3.4, 1.6, 11, 6, 2, 12 );
	const p = g.attributes.position;
	for ( let i = 0; i < p.count; i ++ ) {

		let x = p.getX( i ), y = p.getY( i );
		const z = p.getZ( i );
		const bow = Math.max( 0, ( z - 1.5 ) / 4 );
		x *= 1 - Math.min( 0.95, bow * bow );
		if ( y < 0 ) x *= 0.55 + 0.45 * ( 1 + y / 0.8 ) * 0.5 + 0.2;
		y += bow * bow * 0.5;
		p.setXYZ( i, x, y, z );

	}

	g.computeVertexNormals();
	return g;

}

export function createBoat( cfg, waveAmplitude ) {

	const group = new THREE.Group();
	group.name = 'boat';
	const white = new THREE.MeshStandardNodeMaterial( { color: 0xe8ecef, roughness: 0.5 } );
	const blue = new THREE.MeshStandardNodeMaterial( { color: 0x1d4f8a, roughness: 0.6 } );
	const antifouling = new THREE.MeshStandardNodeMaterial( { color: 0x5a1c16, roughness: 0.9 } );

	const h = new THREE.Mesh( hull(), white );
	h.position.y = 0.35;
	group.add( h );
	// Partie immergée (antifouling) : visible depuis le fond.
	const keel = new THREE.Mesh( hull(), antifouling );
	keel.scale.set( 0.985, 0.6, 0.985 );
	keel.position.y = - 0.1;
	group.add( keel );
	const stripe = new THREE.Mesh( new THREE.BoxGeometry( 3.45, 0.18, 8 ), blue );
	stripe.position.set( 0, 0.75, - 0.8 );
	group.add( stripe );
	const cabin = new THREE.Mesh( new THREE.BoxGeometry( 2.6, 1.6, 3.6 ), white );
	cabin.position.set( 0, 1.9, - 0.6 );
	group.add( cabin );
	const roof = new THREE.Mesh( new THREE.BoxGeometry( 3, 0.12, 5 ), blue );
	roof.position.set( 0, 2.76, - 1 );
	group.add( roof );
	const ladder = new THREE.Mesh( new THREE.BoxGeometry( 0.6, 1.8, 0.08 ), blue );
	ladder.position.set( 0, - 0.2, - 5.55 );
	group.add( ladder );

	group.position.set( cfg.boat.x, 0, cfg.boat.z );
	group.rotation.y = THREE.MathUtils.degToRad( cfg.boat.heading );

	// Côte lointaine : îlot bas sableux et collines boisées (visibles seulement hors de l'eau).
	const coast = new THREE.Group();
	coast.name = 'coast';
	const az = THREE.MathUtils.degToRad( cfg.coast.direction );
	const sand = new THREE.MeshStandardNodeMaterial( { color: 0xd8c9a0, roughness: 1 } );
	const green = new THREE.MeshStandardNodeMaterial( { color: 0x2e5a2a, roughness: 1 } );
	for ( let i = 0; i < 5; i ++ ) {

		const a = az + ( i - 2 ) * 0.09;
		const d = cfg.coast.distance + ( i % 2 ) * 120;
		const isl = new THREE.Mesh( new THREE.SphereGeometry( 1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2 ), i === 2 ? sand : green );
		isl.scale.set( 140 + i * 20, 18 + ( i % 3 ) * 14, 90 );
		isl.position.set( Math.sin( a ) * d, - 2, Math.cos( a ) * d );
		isl.rotation.y = a;
		coast.add( isl );

	}

	// Îlots (config islets : direction °, distance, largeur, hauteur) : colline boisée sur une plage.
	for ( const it of cfg.islets || [] ) {

		const a = THREE.MathUtils.degToRad( it.direction );
		const hill = new THREE.Mesh( new THREE.SphereGeometry( 1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2 ), green );
		hill.scale.set( it.width / 2, it.height, it.width / 2.6 );
		hill.position.set( Math.sin( a ) * it.distance, - 1, Math.cos( a ) * it.distance );
		const shore = new THREE.Mesh( new THREE.CylinderGeometry( 1, 1, 1, 20 ), sand );
		shore.scale.set( it.width * 0.6, 2.4, it.width * 0.48 );
		shore.position.copy( hill.position );
		coast.add( hill, shore );

	}

	const beach = new THREE.Mesh( new THREE.CylinderGeometry( 1, 1, 1, 24 ), sand );
	beach.scale.set( 420, 3, 110 );
	beach.position.set( Math.sin( az ) * cfg.coast.distance, - 1, Math.cos( az ) * cfg.coast.distance );
	beach.rotation.y = az;
	coast.add( beach );

	return {
		group, coast,
		update( t, cameraY ) {

			const x = group.position.x, z = group.position.z;
			group.position.y = waveHeight( x, z, t, waveAmplitude ) * 0.6;
			group.rotation.x = ( waveHeight( x, z + 4, t, waveAmplitude ) - waveHeight( x, z - 4, t, waveAmplitude ) ) * 0.05;
			group.rotation.z = ( waveHeight( x + 1.5, z, t, waveAmplitude ) - waveHeight( x - 1.5, z, t, waveAmplitude ) ) * 0.08;
			// La côte n'est dessinée qu'au-dessus de l'eau (sous l'eau, la brume la cache de toute façon).
			coast.visible = cameraY > - 0.2;

		}
	};

}
