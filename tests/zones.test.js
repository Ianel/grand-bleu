import { test } from 'node:test';
import assert from 'node:assert/strict';
import world from '../src/worlds/great-barrier-reef.js';
import { createHeightfield } from '../src/world/heightfield.js';
import { buildZoneTerrain, terrainIndex } from '../src/world/terrainMesh.js';
import { placeZone } from '../src/world/placement.js';
import { keepInstance } from '../src/world/floraTypes.js';

const hf = createHeightfield( world.terrain, world.seed );
const S = world.zoneSize;

test( 'zones : le relief se raccorde exactement entre deux zones voisines', () => {

	const a = buildZoneTerrain( hf, world.seed, 0, 192, S, 32 );
	const b = buildZoneTerrain( hf, world.seed, S, 192, S, 32 );
	const v = 33;
	for ( let j = 0; j < v; j ++ ) {

		const ia = ( j * v + 32 ) * 3, ib = ( j * v ) * 3; // bord droit de a, bord gauche de b
		assert.equal( a.positions[ ia ], b.positions[ ib ] );
		assert.equal( a.positions[ ia + 1 ], b.positions[ ib + 1 ] );
		assert.ok( Math.abs( a.normals[ ia + 1 ] - b.normals[ ib + 1 ] ) < 1e-6, 'normales continues' );

	}

} );

test( 'zones : index du relief valide (grille + jupe)', () => {

	for ( const n of [ 64, 32 ] ) {

		const idx = terrainIndex( n );
		const verts = ( n + 1 ) * ( n + 1 ) + 4 * n;
		let max = 0;
		for ( const i of idx ) max = Math.max( max, i );
		assert.equal( max, verts - 1 );
		assert.equal( idx.length % 3, 0 );

	}

} );

test( 'zones : placement de la flore déterministe et dans la zone', () => {

	const a = placeZone( hf, world.scatter, world.seed, 7, 11, - 64, 192, S );
	const b = placeZone( hf, world.scatter, world.seed, 7, 11, - 64, 192, S );
	assert.deepEqual( Object.keys( a.types ), Object.keys( b.types ) );
	let total = 0;
	for ( const type in a.types ) {

		const t = a.types[ type ];
		assert.deepEqual( t.matrices, b.types[ type ].matrices );
		total += t.count;
		for ( let i = 0; i < t.count; i ++ ) {

			const x = t.matrices[ i * 16 + 12 ], z = t.matrices[ i * 16 + 14 ];
			assert.ok( x >= - 64 && x < 0 && z >= 192 && z < 256, `${type} hors zone : ${x}, ${z}` );
			assert.ok( Number.isFinite( t.matrices[ i * 16 ] ) );

		}

	}

	assert.ok( total > 500, `récif dense attendu près du départ : ${total}` );

} );

test( 'zones : la densité de qualité garde la proportion demandée', () => {

	let kept = 0;
	for ( let i = 0; i < 10000; i ++ ) if ( keepInstance( i, 0.45 ) ) kept ++;
	assert.ok( Math.abs( kept / 10000 - 0.45 ) < 0.03, `${kept}` );

} );
