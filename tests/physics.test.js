import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDiver, netBuoyancyForce, neutralBcdGas, pressureBar, bcdVolume } from '../src/player/buoyancy.js';
import { createBreathing, updateBreathing } from '../src/player/breathing.js';
import { waterOptics, apparentColor, snellWindowHalfAngle } from '../src/ocean/absorption.js';

test( 'pression : 1 bar en surface, 2 bar à 10 m', () => {

	assert.equal( pressureBar( 0 ), 1 );
	assert.equal( pressureBar( 10 ), 2 );

} );

test( 'gilet : le volume suit la loi de Boyle', () => {

	const d = createDiver( { bcdGas: 0.006 } );
	assert.ok( Math.abs( bcdVolume( d, 10 ) - 0.003 ) < 1e-9 );
	assert.ok( Math.abs( bcdVolume( d, 30 ) - 0.0015 ) < 1e-9 );

} );

test( 'flottabilité : on coule de plus en plus en descendant (néoprène + gilet comprimés)', () => {

	const d = createDiver();
	const f5 = netBuoyancyForce( d, 5 );
	const f20 = netBuoyancyForce( d, 20 );
	assert.ok( f20 < f5, `${f20} < ${f5}` );

} );

test( 'flottabilité : le gilet calculé rend le plongeur neutre', () => {

	const d = createDiver();
	d.bcdGas = neutralBcdGas( d, 12 );
	assert.ok( Math.abs( netBuoyancyForce( d, 12 ) ) < 1e-6 );

} );

test( 'flottabilité : inspirer fait monter, expirer descendre (quelques newtons)', () => {

	const d = createDiver();
	const up = netBuoyancyForce( d, 10, 1 ) - netBuoyancyForce( d, 10, 0 );
	const down = netBuoyancyForce( d, 10, - 1 ) - netBuoyancyForce( d, 10, 0 );
	assert.ok( up > 1 && up < 6, `inspiration : ${up} N` );
	assert.ok( down < - 1 && down > - 6, `expiration : ${down} N` );

} );

test( 'flottabilité : sans combinaison, moins de variation avec la profondeur', () => {

	const avec = createDiver();
	const sans = createDiver( { wetsuitGas: 0 } );
	const dAvec = netBuoyancyForce( avec, 0 ) - netBuoyancyForce( avec, 30 );
	const dSans = netBuoyancyForce( sans, 0 ) - netBuoyancyForce( sans, 30 );
	assert.ok( dSans < dAvec );

} );

test( 'respiration : un cycle complet repasse par les quatre phases', () => {

	const b = createBreathing();
	const seen = [];
	b.onPhase = ( p ) => seen.push( p );
	for ( let i = 0; i < 800; i ++ ) updateBreathing( b, 1 / 60 );
	assert.deepEqual( seen.slice( 0, 4 ), [ 'holdIn', 'exhale', 'holdOut', 'inhale' ] );
	assert.ok( b.lung >= - 1 && b.lung <= 1 );

} );

test( 'absorption : le rouge disparaît avant le vert, puis le bleu', () => {

	const o = waterOptics( { absorption: [ 0.35, 0.07, 0.03 ], visibility: 22 } );
	const white = [ 1, 1, 1 ];
	const c3 = apparentColor( o, white, 3, 2 );
	const c20 = apparentColor( o, white, 20, 2 );
	assert.ok( c3[ 0 ] > 0.1, 'rouge encore présent à 3 m (≈ 15 %)' );
	assert.ok( c20[ 0 ] < 0.01, 'rouge éteint à 20 m' );
	assert.ok( c20[ 2 ] > c20[ 1 ] && c20[ 1 ] > c20[ 0 ], 'ordre bleu > vert > rouge à 20 m' );

} );

test( 'absorption : un objet lointain prend la couleur de l\'eau', () => {

	const o = waterOptics( { absorption: [ 0.35, 0.07, 0.03 ], visibility: 22 } );
	const red = apparentColor( o, [ 1, 0, 0 ], 5, 60 );
	const blue = apparentColor( o, [ 0, 0, 1 ], 5, 60 );
	for ( let c = 0; c < 3; c ++ ) assert.ok( Math.abs( red[ c ] - blue[ c ] ) < 0.01 );

} );

test( 'fenêtre de Snell : demi-angle ≈ 48,6°', () => {

	assert.ok( Math.abs( snellWindowHalfAngle() - 48.6 ) < 0.1 );

} );
