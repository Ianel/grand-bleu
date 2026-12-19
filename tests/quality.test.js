import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DynamicScale } from '../src/core/quality.js';

// Faux moteur : coût d'une image proportionnel au nombre de pixels, plafonné à 60 Hz.
function fake( fullMs ) {

	const engine = { renderScale: 1, renderer: { xr: { isPresenting: false } }, setRenderScale( v ) { this.renderScale = Math.min( 1, Math.max( 0.5, Math.round( v * 100 ) / 100 ) ); } };
	const ms = () => Math.max( 1000 / 60, fullMs * engine.renderScale * engine.renderScale );
	return { engine, ms };

}

function run( fullMs, seconds ) {

	const { engine, ms } = fake( fullMs );
	const dyn = new DynamicScale( engine );
	const scales = [];
	let t = 0, changes = 0, last = 1;
	while ( t < seconds ) {

		const dt = ms() / 1000;
		dyn.update( dt, ms() );
		t += dt;
		if ( engine.renderScale !== last ) { changes ++; last = engine.renderScale; }
		if ( t > seconds - 60 ) scales.push( engine.renderScale );

	}

	return { engine, ms, changes, scales };

}

test( 'échelle dynamique : atteint 60 img/s quand c\'est possible', () => {

	const { ms, engine } = run( 30, 120 ); // 30 ms en pleine résolution : il faut ≈ 0,74
	assert.ok( ms() < 17.5, `${ms().toFixed( 1 )} ms à l'échelle ${engine.renderScale}` );
	assert.ok( engine.renderScale >= 0.65, `échelle ${engine.renderScale} pas plus basse que nécessaire` );

} );

test( 'échelle dynamique : peu de changements une fois stabilisée (pas d\'oscillation)', () => {

	const { scales } = run( 30, 300 );
	let changes = 0;
	for ( let i = 1; i < scales.length; i ++ ) if ( scales[ i ] !== scales[ i - 1 ] ) changes ++;
	assert.ok( changes <= 4, `${changes} changements pendant la dernière minute` );

} );

test( 'échelle dynamique : machine rapide, reste à 1', () => {

	const { engine } = run( 12, 60 );
	assert.equal( engine.renderScale, 1 );

} );
