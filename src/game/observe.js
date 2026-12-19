// Observation des espèces et appareil photo. Toutes les 0,2 s, on rassemble des points de
// la faune proche (bancs échantillonnés, poissons d'abri, animaux) dans un tableau réutilisé,
// puis on cherche ce que le plongeur regarde (src/dive/sightings.js).
// Photo (clic droit) : rendu sans les bras ni le masque, copié en JPEG 1280 px, avec l'espèce
// cadrée, la profondeur et la date. Un éclair blanc confirme la prise de vue.

import * as THREE from 'three/webgpu';
import { pickTarget, createSightings, updateSightings, markSeen, sightRange, GAZE_COS, PHOTO_COS } from '../dive/sightings.js';

const MAX = 768, STEP = 0.2, NEAR = 30;

export function createObserver( { W, engine, body, store, toast } ) {

	const { world, schools, animals, zones } = W;
	const sheets = world.species || {};
	const ids = Object.keys( sheets );
	const index = new Map( ids.map( ( id, i ) => [ id, i ] ) );
	const pts = new Float32Array( MAX * 4 );
	const kind = new Int16Array( MAX );
	let n = 0, timer = 0, sightings = createSightings();
	let record = null, onNew = null;
	let shot = null; // photo demandée, prise juste après le prochain rendu
	const fwd = new THREE.Vector3();
	const flash = document.createElement( 'div' );
	flash.id = 'flash';
	document.body.appendChild( flash );
	const out = document.createElement( 'canvas' );
	const ctx = out.getContext( '2d' );

	function push( id, x, y, z, length, cx, cz ) {

		const k = index.get( id );
		if ( k === undefined || n >= MAX ) return;
		if ( Math.abs( x - cx ) > NEAR || Math.abs( z - cz ) > NEAR ) return;
		pts[ n * 4 ] = x; pts[ n * 4 + 1 ] = y; pts[ n * 4 + 2 ] = z; pts[ n * 4 + 3 ] = sightRange( length );
		kind[ n ] = k;
		n ++;

	}

	function gather( p ) {

		n = 0;
		for ( const a of animals.list ) if ( a.mesh.visible ) push( a.species, a.brain.x, a.brain.y, a.brain.z, a.length, p.x, p.z );
		for ( const m of schools.group.children ) {

			if ( ! m.visible || ! m.isInstancedMesh ) continue;
			const id = m.name.slice( 7 ); // « school. »
			const len = ( m.userData.length || 0.25 ) * 1.4; // un banc se voit de plus loin
			const a = m.instanceMatrix.array, step = Math.max( 1, m.count >> 4 );
			for ( let i = 0; i < m.count; i += step ) push( id, a[ i * 16 + 12 ], a[ i * 16 + 13 ], a[ i * 16 + 14 ], len, p.x, p.z );

		}

		zones.forEachBuilt( ( z ) => {

			if ( ! z.residents ) return;
			for ( const m of z.residents ) {

				const h = m.geometry.attributes.home.array, id = m.name.slice( 9 ); // « resident. »
				for ( let i = 0; i < m.count; i += 4 ) push( id, h[ i * 4 ], h[ i * 4 + 1 ], h[ i * 4 + 2 ], 0.12, p.x, p.z );

			}

		} );

	}

	function aim( camera, cos ) {

		camera.getWorldDirection( fwd );
		const p = camera.getWorldPosition( _p );
		const i = pickTarget( p.x, p.y, p.z, fwd.x, fwd.y, fwd.z, pts, n, cos );
		return i < 0 ? null : ids[ kind[ i ] ];

	}

	const _p = new THREE.Vector3();

	async function seen( id, how ) {

		if ( record ) record.species.push( id );
		const first = await store.markSpecies( id, world.id );
		if ( first ) record && record.newSpecies.push( id );
		toast( `${first ? 'Nouvelle espèce' : how} : ${sheets[ id ].name}`, 2600 );
		if ( onNew ) onNew( id, first );

	}

	return {
		sheets,
		set onNew( fn ) {

			onNew = fn;

		},
		/** Début de plongée : nouvelle liste d'espèces vues. */
		begin( r ) {

			record = r;
			record.newSpecies = [];
			sightings = createSightings();
			shot = null;

		},
		update( dt, camera, active ) {

			if ( ! active ) return;
			timer += dt;
			if ( timer < STEP ) return;
			const step = timer;
			timer = 0;
			gather( camera.getWorldPosition( _p ) );
			const got = updateSightings( sightings, aim( camera, GAZE_COS ), step );
			if ( got ) seen( got, 'Observée' );

		},
		/** Clic droit : la photo sera prise au prochain rendu, sans les bras. */
		requestPhoto( camera, depth ) {

			if ( shot ) return;
			gather( camera.getWorldPosition( _p ) );
			shot = { species: aim( camera, PHOTO_COS ), depth };
			body.setVisible( false );

		},
		/** Appelé juste après renderer.render() (même tâche : le canevas est encore valide). */
		afterRender() {

			if ( ! shot ) return;
			const s = shot;
			shot = null;
			const src = engine.renderer.domElement;
			const w = Math.min( 1280, src.width ), h = Math.round( w * src.height / src.width );
			out.width = w; out.height = h;
			ctx.drawImage( src, 0, 0, w, h );
			body.setVisible( true );
			flash.classList.remove( 'on' );
			void flash.offsetWidth;
			flash.classList.add( 'on' );
			if ( record ) record.photos ++;
			out.toBlob( ( blob ) => {

				if ( ! blob ) return;
				store.addPhoto( { blob, species: s.species, world: world.id, depth: s.depth, date: Date.now() } );

			}, 'image/jpeg', 0.88 );
			if ( s.species && markSeen( sightings, s.species ) ) seen( s.species, 'Photographiée' );
			else toast( s.species ? `Photo : ${sheets[ s.species ].name}` : 'Photo', 1500 );

		}
	};

}
