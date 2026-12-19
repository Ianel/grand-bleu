import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTank, breathe, airStatus, airRate, minutesToReserve } from '../src/dive/air.js';
import { createSafety, updateSafety } from '../src/dive/safety.js';
import { createThermal, updateThermal } from '../src/dive/thermal.js';
import { createRecord, trackRecord, resetTracking, averageDepth, formatDuration } from '../src/dive/record.js';

test( 'air : ≈ 45 min à 10 m au repos jusqu\'à la réserve', () => {

	const tank = createTank();
	let t = 0;
	while ( airStatus( tank ) === 'ok' ) { breathe( tank, 1, 10, 0, 0 ); t ++; }
	assert.ok( Math.abs( t / 60 - 45 ) < 1, `${( t / 60 ).toFixed( 1 )} min` );
	assert.equal( Math.round( minutesToReserve( createTank(), 10, 0, 0 ) ), 45 );

} );

test( 'air : plus profond, effort et froid consomment plus ; le scooter épargne l\'effort', () => {

	assert.ok( airRate( 30, 0 ) > airRate( 10, 0 ) );
	assert.ok( airRate( 10, 1 ) > airRate( 10, 0 ) );
	assert.ok( airRate( 10, 0, 1 ) > airRate( 10, 0, 0 ) );
	assert.ok( airRate( 10, 1, 0, { scooter: true } ) < airRate( 10, 1 ) );

} );

test( 'air : la masse d\'air consommée allège le bloc (≈ 2,9 kg pour 200 bar)', () => {

	const tank = createTank();
	let kg = 0;
	while ( tank.pressure > 0 ) kg += breathe( tank, 10, 10, 0.5, 0 );
	assert.ok( Math.abs( kg - 2.88 ) < 0.05, `${kg.toFixed( 2 )} kg` );
	assert.equal( airStatus( tank ), 'empty' );
	assert.equal( breathe( tank, 1, 10, 0, 0 ), 0 );

} );

test( 'sécurité : remontée trop rapide comptée une fois par épisode', () => {

	const s = createSafety();
	let d = 20;
	for ( let i = 0; i < 60; i ++ ) updateSafety( s, d, 1 );        // stable
	for ( let i = 0; i < 40; i ++ ) { d -= 0.3; updateSafety( s, d, 1 ); } // 18 m/min
	assert.equal( s.events.fastAscents, 1 );
	assert.ok( s.fastAscent );
	for ( let i = 0; i < 20; i ++ ) updateSafety( s, d, 1 );
	assert.ok( ! s.fastAscent );

} );

test( 'sécurité : 6 m/min ne déclenche pas d\'alerte', () => {

	const s = createSafety();
	let d = 20;
	for ( let i = 0; i < 100; i ++ ) { d -= 0.1; updateSafety( s, d, 1 ); }
	assert.equal( s.events.fastAscents, 0 );

} );

test( 'sécurité : palier de 3 min à 5 m après une plongée sous 10 m', () => {

	const s = createSafety();
	updateSafety( s, 15, 1 );
	assert.equal( s.stop, 'required' );
	for ( let i = 0; i < 179; i ++ ) updateSafety( s, 5, 1 );
	assert.equal( s.stop, 'running' );
	updateSafety( s, 5, 2 );
	assert.equal( s.stop, 'done' );
	assert.ok( s.events.stopDone );

} );

test( 'sécurité : surface sans palier = palier manqué ; plongée à 8 m : aucun palier', () => {

	const s = createSafety();
	updateSafety( s, 15, 1 ); updateSafety( s, 0.2, 1 );
	assert.equal( s.stop, 'missed' );
	const t = createSafety();
	for ( let i = 0; i < 100; i ++ ) updateSafety( t, 8, 1 );
	updateSafety( t, 0.2, 1 );
	assert.equal( t.stop, 'none' );

} );

test( 'sécurité : profondeur maximale de 40 m', () => {

	const s = createSafety();
	updateSafety( s, 41, 1 );
	assert.ok( s.tooDeep );
	assert.equal( s.events.tooDeep, 1 );

} );

test( 'froid : sans combinaison on se refroidit plus vite ; on se réchauffe en surface', () => {

	const a = createThermal(), b = createThermal();
	for ( let i = 0; i < 3600; i ++ ) { updateThermal( a, 1, 26, true, 10 ); updateThermal( b, 1, 26, false, 10 ); }
	assert.ok( a.cold < 0.6 && b.cold > a.cold * 2, `avec ${a.cold.toFixed( 2 )} sans ${b.cold.toFixed( 2 )}` );
	for ( let i = 0; i < 600; i ++ ) updateThermal( b, 1, 26, false, 0 );
	assert.ok( b.cold < 1 );

} );

test( 'fiche : durée, profondeur moyenne, distance sans les sauts', () => {

	resetTracking();
	const r = createRecord( { world: 'gbr', mode: 'realistic', wetsuit: true, time: 'day' } );
	for ( let i = 0; i < 100; i ++ ) trackRecord( r, 1, i * 0.5, - 10, 0 );
	trackRecord( r, 1, 500, 0, 0 ); // retour au bateau : ignoré dans la distance
	assert.equal( r.maxDepth, 10 );
	assert.ok( Math.abs( r.distance - 49.5 ) < 1e-6 );
	assert.ok( Math.abs( averageDepth( r ) - 10 ) < 1e-6 );
	assert.equal( formatDuration( 125 ), '2 min 05 s' );

} );
