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

	for ( const kind of [ 'turtle', 'napoleon', 'shark', 'ray', 'bottom' ] ) {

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

test( 'poisson de fond : passe l\'essentiel du temps posé au fond', () => {

	const a = createAnimal( 'bottom', { x: 0, z: 0, radius: 20 }, 9, () => - 12 );
	const e = env( {} );
	e.height = () => - 12;
	let lying = 0, n = 0;
	for ( let i = 0; i < 15 * 600; i ++ ) {

		stepAnimal( a, 1 / 15, e );
		n ++;
		if ( a.state === 'rest' && a.y < - 11.5 ) lying ++; // au repos, à moins de 50 cm du fond

	}

	assert.ok( lying / n > 0.4, `posé au fond ${Math.round( lying / n * 100 )} % du temps` );

} );

test( 'réglages du monde (tune) : remplacent les valeurs de l\'archétype', () => {

	const a = createAnimal( 'napoleon', { x: 0, z: 0, radius: 15 }, 3, () => - 15, { depth: [ 2, 6 ], cruise: 0.1 } );
	assert.deepEqual( a.K.depth, [ 2, 6 ] );
	assert.equal( a.K.cruise, 0.1 );
	assert.equal( a.K.fear, 2.5 );

} );

test( 'manta : la nuit, boucles complètes au-dessus de la lumière ; le jour, nage libre', () => {

	const m = createAnimal( 'ray', { x: 0, z: 0, radius: 30 }, 11, () => - 12, { feeder: true, cruise: 0.6, depth: [ 3, 14 ] } );
	const e = { ...env(), height: () => - 12, night: true, lights: [ { x: 10, y: - 12, z: 0 } ] };
	let minY = 0, maxY = - 99, upside = 0, far = 0;
	for ( let i = 0; i < 15 * 180; i ++ ) {

		stepAnimal( m, 1 / 15, e );
		if ( m.looping ) {

			minY = Math.min( minY, m.y ); maxY = Math.max( maxY, m.y );
			// Haut de la boucle : vitesse horizontale opposée au sens de la boucle (sur le dos).
			if ( m.vx * m.loopDir[ 0 ] + m.vz * m.loopDir[ 1 ] < - 0.3 ) upside ++;
			far = Math.max( far, Math.hypot( m.x - 10, m.z ) );

		}

	}

	assert.ok( maxY - minY > 3, `amplitude verticale ${( maxY - minY ).toFixed( 1 )} m` );
	assert.ok( upside > 50, 'passe sur le dos en haut de la boucle' );
	assert.ok( far < 6.5, `reste au-dessus de la lumière (${far.toFixed( 1 )} m)` );
	assert.ok( minY > - 12 + 0.5, 'ne touche pas le fond' );
	e.night = false;
	for ( let i = 0; i < 15 * 10; i ++ ) stepAnimal( m, 1 / 15, e );
	assert.equal( m.looping, false );
	assert.notEqual( m.state, 'feed' );

} );

test( 'dauphins : les suivants restent groupés derrière le meneur', () => {

	const e = { ...env(), height: () => - 30 };
	const lead = createAnimal( 'pod', { x: 0, z: 0, radius: 80 }, 21, () => - 30 );
	const pod = [ lead ];
	for ( let i = 1; i < 5; i ++ ) {

		const d = createAnimal( 'pod', { x: 0, z: 0, radius: 80 }, 21 + i, () => - 30 );
		d.leader = lead; d.offset = [ ( i % 2 ? 1 : - 1 ) * ( 0.8 + i * 0.5 ), 0, - 1 - i * 0.9 ];
		pod.push( d );

	}

	let worst = 0;
	for ( let i = 0; i < 15 * 120; i ++ ) {

		for ( const d of pod ) { d.breath = 1e9; stepAnimal( d, 1 / 15, e ); }
		if ( i > 15 * 20 ) for ( const d of pod ) worst = Math.max( worst, Math.hypot( d.x - lead.x, d.z - lead.z ) );

	}

	assert.ok( worst < 15, `écart maximal au meneur ${worst.toFixed( 1 )} m` );
	assert.ok( Math.hypot( lead.x, lead.z ) > 5, 'le groupe se déplace' );

} );

test( 'requin-baleine (réglages de Nosy Be) : reste en pleine eau, près de la surface', async () => {

	const { default: nosyBe } = await import( '../src/worlds/nosy-be.js' );
	const spec = nosyBe.animals.find( ( a ) => a.species === 'rhincodon-typus' );
	const floor = () => - 30;
	const w = createAnimal( spec.kind, { x: 0, z: 0, radius: spec.radius }, 7, floor, spec.tune );
	const e = { ...env(), height: floor };
	let deepest = 0, shallowest = - 99;
	for ( let i = 0; i < 15 * 600; i ++ ) {

		stepAnimal( w, 1 / 15, e );
		if ( i > 15 * 30 ) { deepest = Math.min( deepest, w.y ); shallowest = Math.max( shallowest, w.y ); }

	}

	assert.ok( deepest > - 12, `jamais plus bas que 12 m (min y = ${deepest.toFixed( 1 )})` );
	assert.ok( shallowest < - 0.8, `ne sort pas de l'eau (max y = ${shallowest.toFixed( 1 )})` );
	assert.ok( Math.hypot( w.x, w.z ) < spec.radius + 10, 'reste sur son territoire' );

} );
