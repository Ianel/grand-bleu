// Carnet sauvegardé dans IndexedDB : plongées (bilans), espèces observées, photos (JPEG).
// Si IndexedDB est indisponible (navigation privée stricte), le carnet vit en mémoire.

const DB = 'grandbleu', VERSION = 1;

function req( r ) {

	return new Promise( ( resolve, reject ) => {

		r.onsuccess = () => resolve( r.result );
		r.onerror = () => reject( r.error );

	} );

}

export async function openStore() {

	let db = null;
	try {

		const r = indexedDB.open( DB, VERSION );
		r.onupgradeneeded = () => {

			const d = r.result;
			d.createObjectStore( 'dives', { keyPath: 'id', autoIncrement: true } );
			d.createObjectStore( 'species', { keyPath: 'id' } );
			d.createObjectStore( 'photos', { keyPath: 'id', autoIncrement: true } );

		};
		db = await req( r );

	} catch ( e ) {

		console.warn( 'Carnet non sauvegardé (IndexedDB indisponible) :', e );

	}

	const mem = { dives: [], species: new Map(), photos: [] };
	const tx = ( name, mode = 'readonly' ) => db.transaction( name, mode ).objectStore( name );

	return {
		persistent: !! db,
		async addDive( r ) {

			const { safety, ...rest } = r;
			const row = { ...rest, safety: safety ? { fastAscents: safety.fastAscents, stop: safety.stop } : null };
			if ( ! db ) { mem.dives.push( { ...row, id: mem.dives.length + 1 } ); return; }
			await req( tx( 'dives', 'readwrite' ).add( row ) );

		},
		async dives() {

			return db ? req( tx( 'dives' ).getAll() ) : mem.dives.slice();

		},
		/** Espèce observée : retourne vrai si c'est la première fois (tous mondes et plongées). */
		async markSpecies( id, world ) {

			const now = Date.now();
			if ( ! db ) {

				const had = mem.species.has( id );
				const s = mem.species.get( id ) || { id, world, first: now, count: 0 };
				s.count ++; mem.species.set( id, s );
				return ! had;

			}

			const store = tx( 'species', 'readwrite' );
			const s = await req( store.get( id ) );
			await req( store.put( s ? { ...s, count: s.count + 1, last: now } : { id, world, first: now, last: now, count: 1 } ) );
			return ! s;

		},
		async species() {

			return db ? req( tx( 'species' ).getAll() ) : [ ...mem.species.values() ];

		},
		async addPhoto( p ) {

			if ( ! db ) { mem.photos.push( { ...p, id: mem.photos.length + 1 } ); return; }
			await req( tx( 'photos', 'readwrite' ).add( p ) );

		},
		async photos() {

			return db ? req( tx( 'photos' ).getAll() ) : mem.photos.slice();

		}
	};

}
