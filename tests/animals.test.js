import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAnimal, stepAnimal } from '../src/fauna/animalBrain.js';

// Fond plat à 8 m, paroi en z = 50 (pour le requin).
const env = ( player ) => ( {
	height: () => - 8, wallZ: () => 50, bounds: 480,
	player: { x: 100, y: - 4, z: 100, speed: 0, lamp: 0, noise: 0, ...player }
} );

test( 'tortue : remonte respirer à la surface, puis redescend', () => {

	const t = createAnimal( 'turtle', { x: 0, z: 0, radius: 20 }, 3, () => - 8 );
	t.breath = 2;
	const e = env();
	let top = - 99, surfaced = false;
	for ( let i = 0; i < 15 * 60; i ++ ) {

		stepAnimal( t, 1 / 15, e );
		top = Math.max( top, t.y );
		if ( t.state === 'breathe' ) surfaced = true;

	}

	assert.ok( surfaced, 'état « respirer » atteint' );
	assert.ok( top > - 0.8, `a atteint la surface (max y = ${top.toFixed( 2 )})` );
	assert.ok( t.y < - 2, `est redescendue (y = ${t.y.toFixed( 2 )})` );

} );

test( 'tortue : fuit un plongeur rapide, reste près d\'un plongeur lent', () => {

	const slow = createAnimal( 'turtle', { x: 0, z: 0, radius: 20 }, 5, () => - 8 );
	const fast = createAnimal( 'turtle', { x: 0, z: 0, radius: 20 }, 5, () => - 8 );
	for ( const a of [ slow, fast ] ) { a.x = 0; a.y = - 5; a.z = 0; a.breath = 1e9; }
	stepAnimal( slow, 1 / 15, env( { x: 0, y: - 5, z: 2.5, speed: 0.3 } ) );
	stepAnimal( fast, 1 / 15, env( { x: 0, y: - 5, z: 2.5, speed: 1.3 } ) );
	assert.notEqual( slow.state, 'flee' );
	assert.equal( fast.state, 'flee' );

} );

test( 'animaux : jamais sous le fond ni hors de l\'eau, valeurs finies', () => {

	for ( const kind of [ 'turtle', 'napoleon', 'shark' ] ) {

		const a = createAnimal( kind, { x: 0, z: 0, radius: 30 }, 11, () => - 40 );
		const e = env( { x: 3, y: - 20, z: 3, speed: 0.2 } );
		e.height = ( x, z ) => - 40 + Math.sin( x * 0.2 ) * 3 + Math.cos( z * 0.15 ) * 3;
		for ( let i = 0; i < 15 * 120; i ++ ) {

			stepAnimal( a, 1 / 15, e );
			assert.ok( Number.isFinite( a.x + a.y + a.z ), kind );
			assert.ok( a.y >= e.height( a.x, a.z ) + 0.1, `${kind} sous le fond` );
			assert.ok( a.y <= - 0.2, `${kind} hors de l'eau` );

		}

	}

} );

test( 'napoléon : vient voir un plongeur immobile', () => {

	const n = createAnimal( 'napoleon', { x: 0, z: 0, radius: 15 }, 7, () => - 15 );
	const e = env( { x: 4, y: - 9, z: 4, speed: 0 } );
	e.height = () => - 15;
	let curious = false, closest = 99;
	for ( let i = 0; i < 15 * 90; i ++ ) {

		stepAnimal( n, 1 / 15, e );
		if ( n.state === 'curious' ) curious = true;
		closest = Math.min( closest, Math.hypot( n.x - 4, n.y + 9, n.z - 4 ) );

	}

	assert.ok( curious, 'état « curieux » atteint' );
	assert.ok( closest < 4, `s'est approché à ${closest.toFixed( 1 )} m` );

} );
