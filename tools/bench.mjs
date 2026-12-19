// Mesure de performance (outil de développement). Usage : node tools/bench.mjs [largeur hauteur]
// Charge le jeu figé (?freeze=1, échelle de rendu fixe à 1) en plusieurs points de vue,
// pour chaque backend et chaque qualité, et relève ?debug=1 pendant 5 s.
// Le navigateur sans écran utilise le vrai GPU s'il l'affiche ci-dessous ; il ne remplace
// pas une mesure dans un navigateur à l'écran (composition, vsync).

import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';

const W = Number( process.argv[ 2 ] ) || 1920, H = Number( process.argv[ 3 ] ) || 1080;
const PORT = 8094;
const VIEWS = [
	{ name: 'départ', pos: '-8,-5,232', look: '180,-10' },
	{ name: 'tombant 20 m', pos: '14.5,-19.3,259.6', look: '0,-10' },
	{ name: 'banc 8 m', pos: '7,-8,241', look: '180,0' },
	{ world: 'caribbean', name: 'car. départ', pos: '-20,-9,136', look: '180,-22' },
	{ world: 'caribbean', name: 'car. gorgones', pos: '-230,-11,28', look: '180,-20' },
	{ world: 'caribbean', name: 'car. épave', pos: '-120,-7,-168', look: '0,-15' },
	{ world: 'hawaii', name: 'haw. départ', pos: '34,-6,-76', look: '160,-25' },
	{ world: 'hawaii', name: 'haw. lobes', pos: '50,-10,52', look: '180,-25' },
	{ world: 'hawaii', name: 'haw. mantas nuit', pos: '40,-10.6,-63.5', look: '180,50', extra: '&time=night' },
	{ world: 'nosy-be', name: 'nos. départ', pos: '22,-5,40', look: '180,-22' },
	{ world: 'nosy-be', name: 'nos. herbier', pos: '-82.5,-2.2,-393.5', look: '180,-3' }
];

const server = await serve( PORT );
const browser = await chromium.launch( {
	executablePath: '/usr/bin/google-chrome', headless: true,
	args: [ '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist' ]
} );

const rows = [];
for ( const backend of [ 'webgpu', 'webgl' ] ) for ( const quality of [ 'low', 'medium', 'high' ] ) {

	for ( const v of VIEWS ) {

		const page = await browser.newPage( { viewport: { width: W, height: H }, deviceScaleFactor: 1 } );
		await page.goto( `http://127.0.0.1:${PORT}/?autostart=1&freeze=1&debug=1&quality=${quality}&world=${v.world || 'great-barrier-reef'}&pos=${v.pos}&look=${v.look}` + ( backend === 'webgl' ? '&backend=webgl' : '' ) + ( v.extra || '' ) );
		await page.waitForFunction( () => window.__ready === true, null, { timeout: 90000 } );
		await page.waitForTimeout( 3000 );
		const samples = [];
		for ( let i = 0; i < 20; i ++ ) {

			await page.waitForTimeout( 250 );
			samples.push( await page.evaluate( () => window.__debugStats ) );

		}

		const ms = samples.map( ( s ) => s.ms ).sort( ( a, b ) => a - b );
		const s = samples[ samples.length - 1 ];
		rows.push( { backend, quality, vue: v.name, 'ms médiane': ms[ Math.floor( ms.length / 2 ) ], 'img/s': Math.round( 1000 / ms[ Math.floor( ms.length / 2 ) ] ), 'draw calls': s.drawCalls, 'k triangles': Math.round( s.triangles / 1000 ) } );
		await page.close();

	}

}

console.table( rows );
await browser.close();
server.close();
