// Exploration longue : le plongeur parcourt tous les lieux nommés du monde, à vitesse de nage
// soutenue, pendant N minutes ; on relève les saccades (images > 50 ms), la mémoire JS et le
// nombre de géométries et textures du renderer (stables = pas de fuite).
// Usage : node tools/explore.mjs [minutes=10] [vitesse m/s=3] [webgpu|webgl] [monde=great-barrier-reef]
// Chrome sans écran : mesures indicatives (voir CLAUDE.md).

import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';

const minutes = Number( process.argv[ 2 ] || 10 );
const speed = Number( process.argv[ 3 ] || 3 );
const backend = process.argv[ 4 ] || 'webgpu';
const worldId = process.argv[ 5 ] || 'great-barrier-reef';
const port = 8099;
const server = await serve( port );
const browser = await chromium.launch( {
	executablePath: '/usr/bin/google-chrome', headless: true,
	args: [ '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc' ]
} );
const page = await browser.newPage( { viewport: { width: 1280, height: 720 } } );
const errors = [];
page.on( 'pageerror', ( e ) => errors.push( String( e ) ) );
page.on( 'console', ( m ) => m.type() === 'error' && errors.push( m.text() ) );

const extra = backend === 'webgl' ? '&backend=webgl' : '';
await page.goto( `http://127.0.0.1:${port}/?autostart=1&debug=1&world=${worldId}${extra}` );
await page.waitForFunction( () => window.__ready === true, null, { timeout: 180000 } );

await page.evaluate( async ( { speed, worldId } ) => {

	const world = ( await import( `/src/worlds/${worldId}.js` ) ).default;
	const g = window.__game;
	// Parcours : lieux nommés dans l'ordre du plus proche voisin, depuis le départ.
	const left = world.pois.slice();
	const route = [];
	let cur = { x: world.spawn.x, z: world.spawn.z };
	while ( left.length ) {

		left.sort( ( a, b ) => Math.hypot( a.x - cur.x, a.z - cur.z ) - Math.hypot( b.x - cur.x, b.z - cur.z ) );
		cur = left.shift();
		route.push( cur );

	}

	const stats = window.__explore = { frames: 0, over50: 0, over100: 0, worst: 0, dist: 0, poi: 0, stuck: 0, samples: [] };
	let best = 1e9, since = performance.now(), lastX = null, lastZ = null, climbUntil = 0;
	let last = performance.now(), i = 0;
	const rig = g.engine.playerRig;
	function frame( now ) {

		const dt = now - last; last = now;
		stats.frames ++;
		if ( dt > 50 ) stats.over50 ++;
		if ( dt > 100 ) stats.over100 ++;
		stats.worst = Math.max( stats.worst, dt );
		// Déplacement vers le lieu suivant, à 4 m au-dessus du fond (au moins 2 m sous la surface).
		const t = route[ i % route.length ];
		const pos = rig.position;
		// Distance réellement parcourue (après les collisions de l'image précédente).
		if ( lastX !== null ) stats.dist += Math.hypot( pos.x - lastX, pos.z - lastZ );
		lastX = pos.x; lastZ = pos.z;
		const dx = t.x - pos.x, dz = t.z - pos.z, d = Math.hypot( dx, dz );
		const step = Math.min( d, speed * Math.min( dt, 100 ) / 1000 );
		// Bloqué (sous un surplomb, contre une arche) : on passe au lieu suivant.
		if ( d < best - 0.5 ) { best = d; since = now; }
		// Bloqué 4 s : on remonte vers 3 m (comme un plongeur qui passe par-dessus), puis on repart ;
		// encore bloqué après 12 s : lieu suivant.
		if ( now - since > 4000 && climbUntil < now ) climbUntil = now + 10000;
		if ( now - since > 12000 ) { i ++; stats.stuck ++; best = 1e9; since = now; }
		if ( d < 2 ) { i ++; stats.poi ++; best = 1e9; since = now; } else {

			const nx = pos.x + dx / d * step, nz = pos.z + dz / d * step;
			// Fond à moins de 4 m : à mi-chemin entre le fond et la surface.
			const floor = g.hf.height( nx, nz );
			const y = climbUntil > now ? Math.max( - 3, floor * 0.5 ) : floor > - 4 ? floor * 0.5 : Math.min( - 2, floor + 4 );
			pos.set( nx, pos.y + ( y - pos.y ) * 0.05, nz );

		}

		requestAnimationFrame( frame );

	}

	requestAnimationFrame( frame );

}, { speed, worldId } );

const t0 = Date.now();
const rows = [];
console.log( `Exploration ${minutes} min à ${speed} m/s (${backend})` );
console.log( 'min | img/s | >50 ms | pire ms | km | lieux/bloqués | tas JS Mo | géom. | text. | zones' );
let prev = { frames: 0, over50: 0 };
while ( Date.now() - t0 < minutes * 60000 ) {

	await page.waitForTimeout( 60000 );
	const s = await page.evaluate( () => {

		const e = window.__explore, g = window.__game;
		const m = g.engine.renderer.info.memory;
		const z = g.zones.stats;
		const r = { frames: e.frames, over50: e.over50, worst: e.worst, dist: e.dist, poi: e.poi + '/' + e.stuck,
			heap: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0,
			geo: m.geometries, tex: m.textures, zones: z.built };
		e.worst = 0;
		return r;

	} );
	const fps = ( s.frames - prev.frames ) / 60;
	const row = `${( ( Date.now() - t0 ) / 60000 ).toFixed( 0 ).padStart( 3 )} | ${fps.toFixed( 1 ).padStart( 5 )} | ${String( s.over50 - prev.over50 ).padStart( 6 )} | ${s.worst.toFixed( 0 ).padStart( 7 )} | ${( s.dist / 1000 ).toFixed( 2 )} | ${String( s.poi ).padStart( 5 )} | ${s.heap.toFixed( 0 ).padStart( 9 )} | ${String( s.geo ).padStart( 5 )} | ${String( s.tex ).padStart( 5 )} | ${s.zones}`;
	console.log( row );
	rows.push( s );
	prev = s;

}

console.log( errors.length ? `ERREURS (${errors.length}) :\n` + errors.slice( 0, 10 ).join( '\n' ) : 'Aucune erreur de console.' );
await browser.close();
server.close();
