import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSwimGestures } from '../src/xr/swimGestures.js';

const DT = 1 / 72;

// Une brasse : main droite tenue, tirée de z = -0,5 à z = 0 en 0,4 s (vers soi).
function stroke( g, held = true ) {

	let peak = 0;
	for ( let i = 0; i <= 29; i ++ ) {

		const z = - 0.5 + 0.5 * ( i / 29 );
		const t = g.update( DT, [ null, { held, x: 0.2, y: 1.2, z } ] );
		peak = Math.min( peak, t.z );

	}

	return peak;

}

test( 'gestes : tirer la main vers soi propulse vers l\'avant (−z)', () => {

	const g = createSwimGestures();
	const peak = stroke( g );
	assert.ok( peak < - 1, `poussée max ${peak.toFixed( 2 )} m/s² vers l'avant` );
	assert.ok( peak >= - 2.6 - 1e-9, 'plafonnée' );

} );

test( 'gestes : main ouverte (retour du bras) sans effet', () => {

	const g = createSwimGestures();
	assert.equal( stroke( g, false ), 0 );

} );

test( 'gestes : pousser vers le bas fait monter ; saut de suivi ignoré', () => {

	const g = createSwimGestures();
	let up = 0;
	for ( let i = 0; i <= 20; i ++ ) up = Math.max( up, g.update( DT, [ { held: true, x: - 0.2, y: 1.2 - i * 0.02, z: - 0.3 }, null ] ).y );
	assert.ok( up > 0.5, `vers le haut : ${up.toFixed( 2 )}` );
	const h = createSwimGestures();
	h.update( DT, [ { held: true, x: 0, y: 1, z: 0 }, null ] );
	const t = h.update( DT, [ { held: true, x: 0, y: 1, z: 1 }, null ] ); // 72 m/s : suivi perdu
	assert.equal( t.z, 0 );

} );
