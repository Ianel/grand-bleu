import { test } from 'node:test';
import assert from 'node:assert/strict';
import world from '../src/worlds/great-barrier-reef.js';
import { createHeightfield } from '../src/world/heightfield.js';
import { createSchool, stepSchool } from '../src/fauna/boidsCore.js';

test( 'relief : génération déterministe (même graine → même monde)', () => {

	const a = createHeightfield( world.terrain, world.seed );
	const b = createHeightfield( world.terrain, world.seed );
	for ( let i = 0; i < 50; i ++ ) {

		const x = - 100 + i * 4.1, z = 80 - i * 3.3;
		assert.equal( a.height( x, z ), b.height( x, z ) );

	}

} );

test( 'relief : lagon peu profond, tombant au-delà de 35 m', () => {

	const h = createHeightfield( world.terrain, world.seed );
	const lagoon = h.height( 0, - 300 );
	const deep = h.height( 0, 300 );
	assert.ok( lagoon > - 9 && lagoon < - 1, `lagon : ${lagoon}` );
	assert.ok( deep < - 38, `pied du tombant : ${deep}` );

} );

test( 'relief : le point de départ est dans l\'eau, au-dessus du fond', () => {

	const h = createHeightfield( world.terrain, world.seed );
	const s = world.spawn;
	assert.ok( s.y < 0 && s.y > h.height( s.x, s.z ) );

} );

function runSchool( seed ) {

	const h = createHeightfield( world.terrain, world.seed );
	const cfg = Object.assign( { seed }, world.schools[ 0 ] );
	const s = createSchool( cfg, h.height );
	for ( let i = 0; i < 300; i ++ ) stepSchool( s, 1 / 30 );
	return s;

}

test( 'boids : simulation déterministe et sans valeur invalide', () => {

	const a = runSchool( 4 );
	const b = runSchool( 4 );
	assert.deepEqual( Array.from( a.pos ), Array.from( b.pos ) );
	assert.ok( a.pos.every( Number.isFinite ) );

} );

test( 'boids : le banc reste groupé et ne traverse pas le fond', () => {

	const s = runSchool( 9 );
	const h = createHeightfield( world.terrain, world.seed );
	let cx = 0, cy = 0, cz = 0;
	for ( let i = 0; i < s.n; i ++ ) {

		cx += s.pos[ i * 3 ]; cy += s.pos[ i * 3 + 1 ]; cz += s.pos[ i * 3 + 2 ];
		assert.ok( s.pos[ i * 3 + 1 ] > h.height( s.pos[ i * 3 ], s.pos[ i * 3 + 2 ] ) - 0.3 );

	}

	cx /= s.n; cy /= s.n; cz /= s.n;
	let spread = 0;
	for ( let i = 0; i < s.n; i ++ ) {

		spread += Math.hypot( s.pos[ i * 3 ] - cx, s.pos[ i * 3 + 1 ] - cy, s.pos[ i * 3 + 2 ] - cz );

	}

	assert.ok( spread / s.n < 8, `dispersion moyenne : ${spread / s.n}` );

} );

test( 'boids : un plongeur rapide fait fuir les poissons proches', () => {

	const h = createHeightfield( world.terrain, world.seed );
	const cfg = Object.assign( { seed: 3 }, world.schools[ 0 ] );
	const s = createSchool( cfg, h.height );
	for ( let i = 0; i < 60; i ++ ) stepSchool( s, 1 / 30 );
	let cx = 0, cy = 0, cz = 0;
	for ( let i = 0; i < s.n; i ++ ) { cx += s.pos[ i * 3 ]; cy += s.pos[ i * 3 + 1 ]; cz += s.pos[ i * 3 + 2 ]; }
	cx /= s.n; cy /= s.n; cz /= s.n;
	Object.assign( s.player, { x: cx, y: cy, z: cz, speed: 1.3 } );
	const near = () => { let k = 0; for ( let i = 0; i < s.n; i ++ ) if ( Math.hypot( s.pos[ i * 3 ] - cx, s.pos[ i * 3 + 1 ] - cy, s.pos[ i * 3 + 2 ] - cz ) < 2 ) k ++; return k; };
	const before = near();
	for ( let i = 0; i < 60; i ++ ) stepSchool( s, 1 / 30 );
	assert.ok( near() < before * 0.5, `${near()} poissons encore à moins de 2 m (avant : ${before})` );

} );
