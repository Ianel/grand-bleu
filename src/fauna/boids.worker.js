// Worker des bancs de poissons (module autonome : l'importmap ne s'applique pas ici,
// on n'importe donc que des chemins relatifs, jamais Three.js).

import { createSchool, stepSchool } from './boidsCore.js';
import { createHeightfield } from '../world/heightfield.js';

const STEP = 1 / 30;
let schools = [];
let running = false;

self.onmessage = async ( e ) => {

	const msg = e.data;
	if ( msg.type === 'init' ) {

		const world = ( await import( msg.worldModule ) ).default;
		const hf = createHeightfield( world.terrain, world.seed );
		schools = msg.schools.map( ( cfg ) => createSchool( cfg, hf.height ) );
		running = true;
		tick();

	} else if ( msg.type === 'player' ) {

		for ( const s of schools ) Object.assign( s.player, msg.player );

	} else if ( msg.type === 'return' ) {

		// Le fil principal rend les tampons : on les réutilise (aucune allocation par image).
		spare[ msg.index ] = msg.buffer;

	}

};

const spare = [];

function tick() {

	if ( ! running ) return;
	for ( let k = 0; k < schools.length; k ++ ) {

		const s = schools[ k ];
		stepSchool( s, STEP );
		let buf = spare[ k ];
		spare[ k ] = null;
		if ( ! buf || buf.byteLength !== s.n * 6 * 4 ) buf = new ArrayBuffer( s.n * 6 * 4 );
		const out = new Float32Array( buf );
		out.set( s.pos, 0 );
		out.set( s.vel, s.n * 3 );
		self.postMessage( { type: 'state', index: k, buffer: buf, time: s.time }, [ buf ] );

	}

	setTimeout( tick, STEP * 1000 );

}
