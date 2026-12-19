// Gestion des zones (64 m) d'un monde d'environ 1 km : génération en worker par ordre de
// distance, construction d'au plus une zone par image (pas de saccade), niveau de détail du
// relief selon la distance, masquage au-delà de ce que l'eau laisse voir, déchargement des
// zones lointaines (géométries et tampons libérés).

import * as THREE from 'three/webgpu';
import { terrainIndex } from './terrainMesh.js';
import { terrainMaterial } from './terrain.js';
import { buildFloraMesh, VARIANTS } from './flora.js';

const LODS = [ 64, 32 ];            // cases par côté : pas de 1 m, puis 2 m
const MAX_IN_FLIGHT = 2;
let budgetMs = 3;                   // temps de construction par image (ms)

export function createZones( { scene, world, density = 1, visibility = 22, workerUrl, onBuilt = null, onDispose = null, extraColliders = null } ) {

	const size = world.zoneSize;
	const n = Math.round( world.size / size );
	const origin = - world.size / 2;
	const view = visibility * 1.6;                 // au-delà, l'eau a tout effacé
	const floraView = visibility * 1.4;            // la flore, petite, disparaît un peu avant
	const floraFull = 6;                           // géométrie complète jusqu'à 6 m du carré
	const lod0 = 24;
	const load = view + size * 0.75;
	const unload = load + 32;

	const indexCache = LODS.map( ( k ) => new THREE.BufferAttribute( terrainIndex( k ), 1 ) );
	const zones = new Array( n * n );
	for ( let iz = 0; iz < n; iz ++ ) for ( let ix = 0; ix < n; ix ++ ) {

		zones[ iz * n + ix ] = { key: iz * n + ix, ix, iz, x0: origin + ix * size, z0: origin + iz * size, state: 'none', d: 0,
			group: null, terrain: null, flora: null, data: null, colliders: null, anchors: null };

	}

	const built = [];      // zones construites (tableau : pas d'itérateur dans la boucle de rendu)
	const queue = [];      // en attente d'envoi au worker
	const toBuild = [];    // reçues, à construire
	let inFlight = 0;
	let scanTimer = 1;
	const stats = { built: 0, queued: 0, inFlight: 0, workerMs: 0, buildMs: 0 };
	const near = [];       // tampon réutilisé pour les collisions
	const waiters = [];

	const worker = new Worker( workerUrl, { type: 'module' } );
	worker.onerror = ( e ) => console.error( 'Worker des zones :', e.message );
	worker.postMessage( { type: 'init', worldModule: new URL( `../worlds/${world.id}.js`, import.meta.url ).href } );
	worker.onmessage = ( e ) => {

		inFlight --;
		const z = zones[ e.data.key ];
		stats.workerMs = e.data.ms;
		if ( z.state !== 'pending' ) return;
		z.data = e.data;
		z.state = 'received';
		toBuild.push( z );

	};

	function rectDistance( z, x, zz ) {

		const dx = Math.max( z.x0 - x, 0, x - ( z.x0 + size ) );
		const dz = Math.max( z.z0 - zz, 0, zz - ( z.z0 + size ) );
		return Math.sqrt( dx * dx + dz * dz );

	}

	// Quatre carrés de 32 m par zone, masqués séparément selon la distance. Les instances qui
	// débordent un peu de la zone (colonies au bord) vont au carré le plus proche.
	function buildFloraQuad( z, type, q, list ) {

		const variant = ( z.ix + z.iz ) % VARIANTS;
		const half = size / 2;
		const qx = q & 1, qz = q >> 1;
		const x0 = qx ? z.x0 + half : z.x0 - 8, z0 = qz ? z.z0 + half : z.z0 - 8;
		const mesh = buildFloraMesh( type, z.data.flora.types[ type ], { variant, density, seed: world.seed, x0, z0, size: half + 8 } );
		if ( mesh ) { z.group.add( mesh ); list.push( mesh ); }

	}

	function buildFlora( z ) {

		const list = [];
		for ( const type in z.data.flora.types ) for ( let q = 0; q < 4; q ++ ) buildFloraQuad( z, type, q, list );
		return list;

	}

	// Construction étalée sur plusieurs images (budget de temps par image) :
	// étape 0 = relief, puis un type de flore et un carré par étape, puis finalisation (poissons, collisions).
	let current = null, step = 0, types = null;

	function buildStep( z ) {

		if ( step === 0 ) {

			z.group = new THREE.Group();
			z.group.name = `zone.${z.ix}.${z.iz}`;
			z.group.visible = false;
			z.terrain = z.data.terrain.map( ( t, i ) => {

				const g = new THREE.BufferGeometry();
				g.setAttribute( 'position', new THREE.BufferAttribute( t.positions, 3 ) );
				g.setAttribute( 'normal', new THREE.BufferAttribute( t.normals, 3 ) );
				g.setAttribute( 'color', new THREE.BufferAttribute( t.colors, 3 ) );
				g.setIndex( indexCache[ i ] );
				g.computeBoundingSphere();
				const mesh = new THREE.Mesh( g, terrainMaterial() );
				mesh.name = 'terrain';
				mesh.visible = i === 0;
				z.group.add( mesh );
				return mesh;

			} );
			z.flora = [];
			types = Object.keys( z.data.flora.types );

		} else if ( step <= types.length * 4 ) {

			buildFloraQuad( z, types[ ( step - 1 ) >> 2 ], ( step - 1 ) & 3, z.flora );

		} else {

			z.colliders = z.data.flora.colliders;
			z.anchors = z.data.flora.anchors;
			z.state = 'built';
			scene.add( z.group );
			built.push( z );
			if ( onBuilt ) onBuilt( z );
			return true;

		}

		step ++;
		return false;

	}

	function abortBuild( z ) {

		if ( z.terrain ) for ( const m of z.terrain ) { m.geometry.index = null; m.geometry.dispose(); }
		if ( z.flora ) for ( const m of z.flora ) m.dispose();
		z.group = z.terrain = z.flora = z.data = null;
		z.state = 'none';

	}

	function dispose( z ) {

		if ( onDispose ) onDispose( z );
		z.group.removeFromParent();
		// L'index est partagé entre zones : on le retire avant de libérer la géométrie.
		for ( const m of z.terrain ) { m.geometry.index = null; m.geometry.dispose(); }
		for ( const m of z.flora ) m.dispose();
		z.group = z.terrain = z.flora = z.data = z.colliders = z.anchors = null;
		z.state = 'none';

	}

	function scan( x, zz ) {

		// Zones à charger : carré autour de la caméra, puis tri par distance.
		const i0 = Math.max( 0, Math.floor( ( x - load - origin ) / size ) ), i1 = Math.min( n - 1, Math.floor( ( x + load - origin ) / size ) );
		const j0 = Math.max( 0, Math.floor( ( zz - load - origin ) / size ) ), j1 = Math.min( n - 1, Math.floor( ( zz + load - origin ) / size ) );
		for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

			const z = zones[ j * n + i ];
			z.d = rectDistance( z, x, zz );
			if ( z.state === 'none' && z.d < load ) { z.state = 'queued'; queue.push( z ); }

		}

		for ( let k = queue.length - 1; k >= 0; k -- ) {

			const z = queue[ k ];
			z.d = rectDistance( z, x, zz );
			if ( z.d > unload ) { z.state = 'none'; queue.splice( k, 1 ); }

		}

		queue.sort( ( a, b ) => b.d - a.d ); // la plus proche à la fin

	}

	function dispatch() {

		while ( inFlight < MAX_IN_FLIGHT && queue.length ) {

			const z = queue.pop();
			z.state = 'pending';
			inFlight ++;
			worker.postMessage( { type: 'zone', key: z.key, ix: z.ix, iz: z.iz, x0: z.x0, z0: z.z0, size, lods: LODS } );

		}

	}

	const api = {
		stats,
		extraColliders,
		update( camPos, dt ) {

			const x = camPos.x, zz = camPos.z;
			scanTimer += dt;
			if ( scanTimer > 0.25 ) { scanTimer = 0; scan( x, zz ); }
			dispatch();

			// Construction : la plus proche d'abord, étalée sur plusieurs images (≈ 3 ms par image).
			const t0 = performance.now();
			while ( performance.now() - t0 < budgetMs ) {

				if ( ! current ) {

					if ( ! toBuild.length ) break;
					let best = 0;
					for ( let k = 1; k < toBuild.length; k ++ ) if ( rectDistance( toBuild[ k ], x, zz ) < rectDistance( toBuild[ best ], x, zz ) ) best = k;
					current = toBuild[ best ];
					toBuild.splice( best, 1 );
					step = 0;
					if ( rectDistance( current, x, zz ) > unload ) { current.state = 'none'; current.data = null; current = null; continue; }

				}

				if ( rectDistance( current, x, zz ) > unload ) { abortBuild( current ); current = null; continue; }
				if ( buildStep( current ) ) current = null;

			}

			if ( performance.now() - t0 > 0.05 ) stats.buildMs = performance.now() - t0;

			for ( let k = built.length - 1; k >= 0; k -- ) {

				const z = built[ k ];
				z.d = rectDistance( z, x, zz );
				if ( z.d > unload ) { dispose( z ); built.splice( k, 1 ); continue; }
				z.group.visible = z.d < view;
				if ( ! z.group.visible ) continue;
				const near0 = z.d < lod0;
				z.terrain[ 0 ].visible = near0;
				z.terrain[ 1 ].visible = ! near0;
				for ( let f = 0; f < z.flora.length; f ++ ) {

					const r = z.flora[ f ].userData.rect;
					const dx = Math.max( r.x0 - x, 0, x - ( r.x0 + r.size ) ), dz = Math.max( r.z0 - zz, 0, zz - ( r.z0 + r.size ) );
					const d2 = dx * dx + dz * dz;
					const mesh = z.flora[ f ];
					mesh.visible = d2 < floraView * floraView;
					// Version allégée hors du carré où se trouve le plongeur (et ses abords).
					const g = d2 < floraFull * floraFull ? mesh.userData.full : mesh.userData.low;
					if ( mesh.geometry !== g ) mesh.geometry = g;

				}

			}

			stats.built = built.length; stats.queued = queue.length; stats.inFlight = inFlight;
			for ( let k = waiters.length - 1; k >= 0; k -- ) if ( waiters[ k ].test() ) { waiters[ k ].resolve(); waiters.splice( k, 1 ); }

		},
		/**
		 * Avant le lancement : génère et construit les zones proches (hors boucle de rendu).
		 * onProgress(f) : part construite (0 à 1) des zones concernées.
		 */
		async preload( x, zz, radius, onProgress = null ) {

			const cam = { x, z: zz };
			const keep = budgetMs;
			budgetMs = 50; // avant le jeu : construire vite
			const done = api.ready( x, zz, radius );
			let finished = false;
			done.then( () => { finished = true; } );
			while ( ! finished ) {

				api.update( cam, 0.3 );
				if ( onProgress ) {

					let n = 0, b = 0;
					for ( const z of zones ) if ( rectDistance( z, x, zz ) < radius ) { n ++; if ( z.state === 'built' ) b ++; }
					onProgress( n ? b / n : 0 );

				}

				await new Promise( ( r ) => setTimeout( r, 5 ) );

			}

			budgetMs = keep;

		},
		/** Promesse résolue quand les zones à moins de radius mètres de (x, z) sont construites. */
		ready( x, zz, radius ) {

			const test = () => {

				for ( const z of zones ) if ( rectDistance( z, x, zz ) < radius && z.state !== 'built' ) return false;
				return true;

			};

			return new Promise( ( resolve ) => waiters.push( { test, resolve } ) );

		},
		/** Change la densité de flore (qualité) : reconstruit la flore des zones construites. */
		setDensity( d ) {

			density = d;
			for ( const z of built ) {

				for ( const m of z.flora ) { m.removeFromParent(); m.dispose(); }
				z.flora = buildFlora( z );

			}

		},
		/** Sphères de collision des zones voisines du point (tableau réutilisé de Float32Array). */
		near( x, zz ) {

			near.length = 0;
			if ( api.extraColliders && api.extraColliders.length ) near.push( api.extraColliders );
			const ci = Math.floor( ( x - origin ) / size ), cj = Math.floor( ( zz - origin ) / size );
			for ( let j = cj - 1; j <= cj + 1; j ++ ) for ( let i = ci - 1; i <= ci + 1; i ++ ) {

				if ( i < 0 || j < 0 || i >= n || j >= n ) continue;
				const z = zones[ j * n + i ];
				if ( z.state === 'built' && z.colliders.length ) near.push( z.colliders );

			}

			return near;

		},
		forEachBuilt( fn ) {

			for ( let k = 0; k < built.length; k ++ ) fn( built[ k ] );

		},
		dispose() {

			worker.terminate();
			for ( const z of built ) dispose( z );
			built.length = 0;

		}
	};

	return api;

}
