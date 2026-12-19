import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHeightfield } from '../src/world/heightfield.js';
import { KINDS } from '../src/fauna/animalBrain.js';
import { TYPES, PALETTES } from '../src/world/floraTypes.js';
import gbr from '../src/worlds/great-barrier-reef.js';
import caribbean from '../src/worlds/caribbean.js';
import { CATALOG } from '../src/worlds/catalog.js';

// Contrat d'un monde : tout ce qu'il nomme existe dans le moteur, et son relief est cohérent.
for ( const world of [ gbr, caribbean ] ) {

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

		}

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

test( 'catalogue : chaque monde disponible a son fichier', async () => {

	for ( const w of CATALOG.filter( ( c ) => c.available ) ) {

		const m = ( await import( `../src/worlds/${w.id}.js` ) ).default;
		assert.equal( m.id, w.id );

	}

} );
