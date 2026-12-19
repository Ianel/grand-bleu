// Images par seconde en jeu réel (pas figé), échelle de rendu dynamique active, en 1080p : quelle
// échelle le jeu atteint pour tenir 60 img/s, sur une vue par monde. Complète bench.mjs (figé,
// échelle 1). Mesure indicative (navigateur sans écran) ; fermer les autres onglets lourds.
// Usage : node tools/fps.mjs [webgpu|webgl] [low|medium|high]
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';
const server = await serve( 8096 );
const browser = await chromium.launch( { executablePath: '/usr/bin/google-chrome', headless: true, args: [ '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist' ] } );
const VIEWS = [
	[ 'great-barrier-reef', 'gbr départ', '-8,-5,232', '180,-10' ],
	[ 'caribbean', 'car. gorgones', '-230,-11,28', '180,-20' ],
	[ 'hawaii', 'haw. lobes', '50,-10,52', '180,-25' ],
	[ 'nosy-be', 'nos. herbier', '-82.5,-2.2,-393.5', '180,-3' ]
];
const [ backend = 'webgpu', quality = 'medium' ] = process.argv.slice( 2 );
for ( const [ w, name, pos, look ] of VIEWS ) {
	const page = await browser.newPage( { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 } );
	await page.goto( `http://127.0.0.1:8096/?autostart=1&debug=1&quality=${quality}&world=${w}&pos=${pos}&look=${look}` + ( backend === 'webgl' ? '&backend=webgl' : '' ) );
	await page.waitForFunction( () => window.__ready === true, null, { timeout: 120000 } );
	await page.waitForTimeout( 15000 );
	const ms = [], sc = [];
	for ( let i = 0; i < 20; i ++ ) { await page.waitForTimeout( 500 ); const s = await page.evaluate( () => [ window.__debugStats.ms, window.__game.engine.renderScale ] ); ms.push( s[ 0 ] ); sc.push( s[ 1 ] ); }
	ms.sort( ( a, b ) => a - b ); sc.sort( ( a, b ) => a - b );
	console.log( `${backend} ${quality} ${name.padEnd( 14 )} ${( 1000 / ms[ 10 ] ).toFixed( 0 )} img/s (médiane ${ms[ 10 ].toFixed( 1 )} ms, pire ${ms[ 19 ].toFixed( 1 )})  échelle ${sc[ 0 ].toFixed( 2 )}–${sc[ 19 ].toFixed( 2 )}` );
	await page.close();
}
await browser.close(); server.close();
