import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickTarget, createSightings, updateSightings, markSeen, GAZE_COS, PHOTO_COS, HOLD, sightRange } from '../src/dive/sightings.js';
import gbr from '../src/worlds/great-barrier-reef.js';
import caribbean from '../src/worlds/caribbean.js';

const pts = new Float32Array( [
	0, 0, - 5, 8,     // droit devant, 5 m
	1.5, 0, - 5, 8,   // ~17° à droite
	0, 0, - 12, 8,    // devant mais trop loin
	0, 0, 5, 8        // derrière
] );

test( 'pickTarget : cible dans l\'axe, ignore loin, derrière et hors cône', () => {

	assert.equal( pickTarget( 0, 0, 0, 0, 0, - 1, pts, 4, GAZE_COS ), 0 );
	assert.equal( pickTarget( 0, 0, 0, 0, 0, - 1, pts.subarray( 4 ), 3, GAZE_COS ), - 1 );
	// La photo cadre plus large.
	assert.equal( pickTarget( 0, 0, 0, 0, 0, - 1, pts.subarray( 4 ), 3, Math.cos( 20 * Math.PI / 180 ) ), 0 );
	assert.ok( PHOTO_COS < GAZE_COS );

} );

test( 'regard soutenu : observée après HOLD secondes, une seule fois', () => {

	const s = createSightings();
	let got = null;
	for ( let t = 0; t < HOLD - 0.1; t += 0.1 ) got = updateSightings( s, 'a', 0.1 ) || got;
	assert.equal( got, null );
	assert.equal( updateSightings( s, 'a', 0.2 ), 'a' );
	assert.equal( updateSightings( s, 'a', 5 ), null );

} );

test( 'regard interrompu : le compte repart de zéro', () => {

	const s = createSightings();
	updateSightings( s, 'a', 1.2 );
	updateSightings( s, null, 0.1 );
	assert.equal( updateSightings( s, 'a', 0.5 ), null );
	assert.equal( updateSightings( s, 'a', 1.1 ), 'a' );

} );

test( 'photo : observée immédiatement', () => {

	const s = createSightings();
	assert.equal( markSeen( s, 'b' ), true );
	assert.equal( markSeen( s, 'b' ), false );
	assert.equal( updateSightings( s, 'b', 10 ), null );

} );

test( 'sightRange : petits poissons de près, grands de plus loin', () => {

	assert.equal( sightRange( 0.1 ), 4 );
	assert.ok( sightRange( 1.6 ) > 10 );

} );

for ( const world of [ gbr, caribbean ] ) test( `${world.name} : chaque espèce présente a une fiche complète`, () => {

	const ids = new Set( [
		...world.residents.map( ( r ) => r.species ),
		...world.schools.map( ( s ) => s.species ),
		...world.animals.map( ( a ) => a.species )
	] );
	for ( const id of ids ) {

		const f = world.species[ id ];
		assert.ok( f, `fiche manquante : ${id}` );
		assert.ok( f.name && f.latin && f.size && f.facts.length >= 2, id );

	}

} );
