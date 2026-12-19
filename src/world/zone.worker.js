// Worker de génération des zones (module autonome : pas d'importmap ici, donc pas de
// Three.js ; uniquement des chemins relatifs vers du JavaScript pur).
// Message 'init' : { worldModule } ; message 'zone' : { key, ix, iz, x0, z0, size, lods:[n…] }.
// Réponse : relief de chaque niveau de détail + flore + collisions + habitats, en tampons transférés.

import { createHeightfield } from './heightfield.js';
import { buildZoneTerrain } from './terrainMesh.js';
import { placeZone } from './placement.js';

let world = null;
let hf = null;
let ready = null;

self.onmessage = async ( e ) => {

	const msg = e.data;
	if ( msg.type === 'init' ) {

		ready = import( msg.worldModule ).then( ( m ) => {

			world = m.default;
			hf = createHeightfield( world.terrain, world.seed );

		} );
		return;

	}

	if ( msg.type !== 'zone' ) return;
	await ready;
	const { key, ix, iz, x0, z0, size, lods } = msg;
	const t0 = performance.now();
	const transfer = [];
	const terrain = lods.map( ( n ) => {

		const t = buildZoneTerrain( hf, world.seed, x0, z0, size, n );
		transfer.push( t.positions.buffer, t.normals.buffer, t.colors.buffer );
		return { n, ...t };

	} );
	const flora = placeZone( hf, world.scatter, world.seed, ix, iz, x0, z0, size );
	for ( const t of Object.values( flora.types ) ) transfer.push( t.matrices.buffer, t.colors.buffer );
	for ( const a of Object.values( flora.anchors ) ) transfer.push( a.buffer );
	transfer.push( flora.colliders.buffer );
	self.postMessage( { type: 'zone', key, terrain, flora, ms: performance.now() - t0 }, transfer );

};
