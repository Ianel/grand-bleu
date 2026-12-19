import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHeightfield } from '../src/world/heightfield.js';
import { KINDS } from '../src/fauna/animalBrain.js';
import { TYPES, PALETTES } from '../src/world/floraTypes.js';
import gbr from '../src/worlds/great-barrier-reef.js';
import caribbean from '../src/worlds/caribbean.js';
import hawaii from '../src/worlds/hawaii.js';
import nosyBe from '../src/worlds/nosy-be.js';
import { CATALOG } from '../src/worlds/catalog.js';

// Contrat d'un monde : tout ce qu'il nomme existe dans le moteur, et son relief est cohérent.
for ( const world of [ gbr, caribbean, hawaii, nosyBe ] ) {

	test( `${world.name} : types de flore, palettes, archétypes et lieux connus`, () => {

		for ( const s of world.scatter.types ) {

			assert.ok( TYPES[ s.type ], `type ${s.type}` );
			assert.ok( Array.isArray( s.palette ) || PALETTES[ s.palette ], `palette ${s.palette}` );

		}

		const types = new Set( world.scatter.types.map( ( s ) => s.type ) );
		for ( const r of world.residents ) assert.ok( types.has( r.from ), `abri ${r.from} de ${r.species}` );
		const pois = new Set( world.pois.map( ( p ) => p.id ) );
		for ( const a of world.animals ) {

			assert.ok( KINDS[ a.kind ], `archétype ${a.kind}` );
			assert.ok( pois.has( a.poi ), `lieu ${a.poi}` );
			assert.ok( ! a.model || [ 'turtle', 'ray', 'fish', 'dolphin', 'seal' ].includes( a.model ), `modèle ${a.model}` );

		}

		for ( const s of world.lightSpots || [] ) assert.ok( pois.has( s.poi ), `lumière ${s.poi}` );
		for ( const s of world.sounds || [] ) assert.ok( [ 'boat', 'surf', 'crunch', 'whale' ].includes( s.type ), `son ${s.type}` );

	} );

	test( `${world.name} : départ et bateau dans l'eau, au-dessus du fond`, () => {

		const hf = createHeightfield( world.terrain, world.seed );
		const s = world.spawn;
		assert.ok( hf.height( s.x, s.z ) < s.y - 2, 'départ au-dessus du fond' );
		assert.ok( hf.height( world.boat.x, world.boat.z ) < - 4, 'bateau sur assez d\'eau' );
		const h = world.bounds.halfSize;
		for ( const p of world.pois ) assert.ok( Math.abs( p.x ) < h && Math.abs( p.z ) < h, p.id );

	} );

}

test( 'Caraïbes : mur vertical, sillons de sable, plaine de l\'épave', () => {

	const hf = createHeightfield( caribbean.terrain, caribbean.seed );
	// Mur : plus de 25 m de dénivelé sur 8 m vers le large.
	const zWall = - hf.wallDistance( 0, 0 );
	assert.ok( hf.height( 0, zWall - 3 ) - hf.height( 0, zWall + 5 ) > 25 );
	// Sillons : sur le plateau, le long d'une ligne parallèle au mur, alternance sable / récif.
	let sand = 0, reef = 0;
	for ( let x = - 400; x < 400; x += 1 ) {

		const v = hf.sandiness( x, zWall - 80 );
		if ( v > 0.8 ) sand ++; else if ( v < 0.2 ) reef ++;

	}

	assert.ok( sand > 80 && reef > 200, `sable ${sand}, récif ${reef}` );
	// Épave posée sur le sable, entre 10 et 15 m.
	const e = caribbean.features.find( ( f ) => f.type === 'wreck' );
	assert.ok( hf.sandiness( e.x, e.z ) > 0.8 );
	assert.ok( - hf.height( e.x, e.z ) > 10 && - hf.height( e.x, e.z ) < 15 );

} );

test( 'Hawaï : tunnel praticable, pente de lave, mantas sous les lumières', () => {

	const hf = createHeightfield( hawaii.terrain, hawaii.seed );
	const T = hawaii.terrain.tubes[ 0 ];
	// Le fond sous la voûte est plat (on y nage) et couvert ; dehors, il ne l'est pas.
	for ( let i = 1; i < T.points.length; i ++ ) {

		const [ ax, az ] = T.points[ i - 1 ], [ bx, bz ] = T.points[ i ];
		const mx = ( ax + bx ) / 2, mz = ( az + bz ) / 2;
		assert.ok( hf.covered( mx, mz ) > 0.9 );
		assert.ok( Math.abs( hf.height( mx - 1.5, mz ) - hf.height( mx + 1.5, mz ) ) < 0.8, 'fond plat' );

	}

	assert.equal( hf.covered( T.points[ 0 ][ 0 ] + 12, T.points[ 0 ][ 1 ] ), 0 );
	// Pente de lave : de 20 à 40 m sur une cinquantaine de mètres (pas un mur vertical).
	const zW = - hf.wallDistance( 0, 0 );
	const drop = hf.height( 0, zW - 5 ) - hf.height( 0, zW + 45 );
	assert.ok( drop > 15 && drop < 30, `dénivelé ${drop}` );
	// Les mantas se nourrissent la nuit au site des lumières.
	const manta = hawaii.animals.find( ( a ) => a.species === 'mobula-alfredi' );
	assert.ok( manta.tune.feeder && hawaii.lightSpots.some( ( s ) => s.poi === manta.poi ) );

} );

test( 'catalogue : chaque monde disponible a son fichier', async () => {

	for ( const w of CATALOG.filter( ( c ) => c.available ) ) {

		const m = ( await import( `../src/worlds/${w.id}.js` ) ).default;
		assert.equal( m.id, w.id );

	}

} );

test( 'Nosy Be : herbier peu profond, requin-baleine au-dessus des grands fonds', () => {

	const hf = createHeightfield( nosyBe.terrain, nosyBe.seed );
	const at = ( id ) => nosyBe.pois.find( ( p ) => p.id === id );
	const herbier = at( 'herbier-tortues' ), large = at( 'grand-large' );
	const dh = - hf.height( herbier.x, herbier.z ), dl = - hf.height( large.x, large.z );
	assert.ok( dh > 1.5 && dh < 7, `herbier à ${dh.toFixed( 1 )} m` );
	assert.ok( dl > 22, `grand large à ${dl.toFixed( 1 )} m` );
	const shark = nosyBe.animals.find( ( a ) => a.species === 'rhincodon-typus' );
	assert.equal( shark.poi, 'grand-large' );
	assert.ok( shark.tune.clear > 15, 'le requin-baleine reste loin du fond' );
	assert.ok( nosyBe.water.visibility < 20, 'eau chargée de plancton' );

} );
