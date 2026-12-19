// Captures de points fixes (outil de développement, jamais requis par le jeu).
// Usage : node tools/shots.mjs [webgpu|webgl|all] [filtre]
// Les erreurs de console comptent comme des échecs. Images dans tools/out/<backend>/.
// Attention : en mode sans écran, le rendu peut être logiciel ; les images/s ne valent rien.

import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const PORT = 8091;
const SHOTS = [
	{ name: 'd03-recif', pos: '0,-3,220', look: '180,-25' },
	{ name: 'd10-tombant', pos: '0,-10,262', look: '0,-12' },
	{ name: 'd20-tombant', pos: '0,-20,260', look: '0,0' },
	{ name: 'd35-tombant', pos: '0,-35,259', look: '0,6' },
	{ name: 'd20-sans-lampe', pos: '14.5,-19.3,260.5', look: '0,-5' },
	{ name: 'd20-avec-lampe', pos: '14.5,-19.3,260.5', look: '0,-5', extra: '&lamp=1' },
	{ name: 'd08-snell', pos: '0,-8,246', look: '0,80' },
	{ name: 'surface-bateau', pos: '-14,0.6,218', look: '0,2' },
	{ name: 'd08-banc', pos: '7,-8,241', look: '180,0' },
	{ name: 'd05-depart', pos: '-8,-5,232', look: '180,-10' },
	{ name: 'd06-depart-bas', pos: '-8,-6,230', look: '90,-30' },
	{ name: 'poi-arche', pos: '97,-9,234', look: '170,-5' },
	{ name: 'poi-surplomb', pos: '-118,-25,240', look: '10,22' },
	{ name: 'poi-benitiers', pos: '-60,-4,-306', look: '180,-35' },
	{ name: 'poi-anemones', pos: '-200,-4,114', look: '180,-30' },
	{ name: 'poi-tables', pos: '-60,-4,140', look: '180,-20' },
	{ name: 'poi-herbier', pos: '120,-3,-370', look: '180,-25' },
	// Caraïbes.
	{ world: 'caribbean', name: 'car-d09-depart', pos: '-20,-9,136', look: '180,-22' },
	{ world: 'caribbean', name: 'car-d12-mur-haut', pos: '0,-12,170', look: '0,-25' },
	{ world: 'caribbean', name: 'car-d22-mur', pos: '0,-22,162', look: '0,5' },
	{ world: 'caribbean', name: 'car-d35-mur', pos: '0,-35,160', look: '0,10' },
	{ world: 'caribbean', name: 'car-surface-bateau', pos: '-26,0.6,140', look: '0,2' },
	{ world: 'caribbean', name: 'car-epave', pos: '-120,-7,-168', look: '0,-15' },
	{ world: 'caribbean', name: 'car-epave-cote', pos: '-98,-8,-190', look: '90,-12' },
	{ world: 'caribbean', name: 'car-sillons', pos: '-350,-9,0', look: '180,-35' },
	{ world: 'caribbean', name: 'car-gorgones', pos: '-230,-11,28', look: '180,-20' },
	{ world: 'caribbean', name: 'car-eponges', pos: '-180,-14,124', look: '180,-15' },
	{ world: 'caribbean', name: 'car-plaine', pos: '60,-6,-218', look: '180,-15' },
	{ world: 'caribbean', name: 'car-herbier', pos: '-60,-3,-405', look: '180,-25' },
	{ world: 'caribbean', name: 'car-cornes', pos: '150,-2,-445', look: '180,-25' },
	{ world: 'hawaii', name: 'haw-depart', pos: '34,-6,-76', look: '160,-25' },
	{ world: 'hawaii', name: 'haw-doigts', pos: '-380,-7,-40', look: '180,-30' },
	{ world: 'hawaii', name: 'haw-tunnel-entree', pos: '-195,-8,-148', look: '180,-12' },
	{ world: 'hawaii', name: 'haw-tunnel-dedans', pos: '-193,-9,-116', look: '180,-5' },
	{ world: 'hawaii', name: 'haw-arche', pos: '-265,-15,87', look: '210,0' },
	{ world: 'hawaii', name: 'haw-pente', pos: '-20,-27,142', look: '270,-5' },
	{ world: 'hawaii', name: 'haw-lobes', pos: '50,-10,52', look: '180,-25' },
	{ world: 'hawaii', name: 'haw-baie', pos: '280,-2,-400', look: '180,-15' },
	{ world: 'nosy-be', name: 'nos-depart', pos: '22,-5,40', look: '180,-22' },
	{ world: 'nosy-be', name: 'nos-mous', pos: '-250,-5,22', look: '20,-25' },
	{ world: 'nosy-be', name: 'nos-anemones', pos: '-100,-5,18', look: '0,-40' },
	{ world: 'nosy-be', name: 'nos-herbier', pos: '-72,-2.6,-412', look: '180,-8' },
	{ world: 'nosy-be', name: 'nos-crete', pos: '-20,-1.2,-70', look: '180,-10' },
	{ world: 'nosy-be', name: 'nos-requin-baleine', pos: '33,-3.5,282', look: '233,-8' },
	{ world: 'nosy-be', name: 'nos-tables', pos: '122,-3,17', look: '230,-15' },
	{ world: 'nosy-be', name: 'nos-tortue-verte', pos: '-82.5,-2.2,-393.5', look: '180,-3' },
	{ world: 'nosy-be', name: 'nos-imbriquee', pos: '123.5,-2.8,18.3', look: '227,-3' },
	{ world: 'nosy-be', name: 'nos-raie', pos: '-229.7,-21,122.5', look: '180,-35' },
	{ world: 'nosy-be', name: 'nos-surface-bateau', pos: '30,0.5,50', look: '330,2' },
	{ world: 'hawaii', name: 'haw-mantas-nuit', pos: '40,-10.6,-63.5', look: '180,50', extra: '&time=night' },
	{ world: 'hawaii', name: 'haw-mantas-jour', pos: '40,-10,-69', look: '180,18' },
	{ world: 'hawaii', name: 'haw-surface-bateau', pos: '28,0.6,-40', look: '180,2' }
];

const which = process.argv[ 2 ] || 'all';
const filter = process.argv[ 3 ] || '';
const backends = which === 'all' ? [ 'webgpu', 'webgl' ] : [ which ];

const server = await serve( PORT );
const browser = await chromium.launch( {
	executablePath: '/usr/bin/google-chrome',
	headless: true,
	args: [ '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist' ]
} );

let failures = 0;
for ( const backend of backends ) {

	await mkdir( new URL( `./out/${backend}/`, import.meta.url ), { recursive: true } );
	for ( const shot of SHOTS.filter( ( s ) => s.name.includes( filter ) ) ) {

		const page = await browser.newPage( { viewport: { width: 1280, height: 720 } } );
		const errors = [];
		const logs = [];
		page.on( 'console', ( m ) => {

			if ( m.type() === 'error' ) { if ( ! /status of 404/.test( m.text() ) ) errors.push( m.text() ); }
			else if ( m.type() === 'warning' ) logs.push( 'warn: ' + m.text() );
			else logs.push( m.text() );

		} );
		page.on( 'pageerror', ( e ) => errors.push( e.message ) );
		page.on( 'response', ( r ) => { if ( r.status() >= 400 && ! r.url().endsWith( 'favicon.ico' ) ) errors.push( `HTTP ${r.status()} ${r.url()}` ); } );
		const url = `http://127.0.0.1:${PORT}/?autostart=1&freeze=1&debug=1&quality=medium&world=${shot.world || 'great-barrier-reef'}&pos=${shot.pos}&look=${shot.look}` +
			( backend === 'webgl' ? '&backend=webgl' : '' ) + ( shot.extra || '' );
		try {

			await page.goto( url );
			// S'arrête aussitôt si le jeu affiche une erreur de démarrage (au lieu d'attendre 60 s).
			await page.waitForFunction( () => window.__ready === true || /Erreur/.test( document.getElementById( 'status' )?.textContent || '' ), null, { timeout: 60000 } );
			if ( ! await page.evaluate( () => window.__ready === true ) ) throw new Error( 'le jeu n\'a pas démarré' );
			await page.waitForTimeout( 1500 );
			const stats = await page.evaluate( () => window.__debugStats );
			const file = new URL( `./out/${backend}/${shot.name}.png`, import.meta.url );
			await page.screenshot( { path: fileURLToPath( file ) } );
			console.log( `${backend} ${shot.name} : ${stats ? `${stats.drawCalls} draw calls, ${Math.round( stats.triangles / 1000 )} k triangles, backend ${stats.backend}` : 'pas de stats'}` );

		} catch ( e ) {

			const status = await page.evaluate( () => document.getElementById( 'status' )?.textContent ).catch( () => '' );
			errors.push( 'Échec : ' + e.message.split( '\n' )[ 0 ] + ' — statut : ' + status );

		}

		for ( const l of logs ) if ( /backend|Mesure|THREE|warn/.test( l ) ) console.log( '   ' + l.slice( 0, 300 ) );
		if ( errors.length ) {

			failures += errors.length;
			for ( const e of errors ) console.log( `   ERREUR : ${e.slice( 0, 500 )}` );

		}

		await page.close();

	}

}

// Informations sur l'adaptateur (pour savoir si le rendu sans écran est matériel ou logiciel).
const page = await browser.newPage();
await page.goto( `http://127.0.0.1:${PORT}/tools/blank.html` ).catch( () => {} );
const adapter = await page.evaluate( async () => {

	const gl = document.createElement( 'canvas' ).getContext( 'webgl2' );
	const ext = gl && gl.getExtension( 'WEBGL_debug_renderer_info' );
	const glName = ext ? gl.getParameter( ext.UNMASKED_RENDERER_WEBGL ) : 'inconnu';
	let gpu = 'pas de WebGPU';
	if ( navigator.gpu ) {

		const a = await navigator.gpu.requestAdapter();
		gpu = a ? `${a.info.vendor} ${a.info.architecture} ${a.info.description || ''}`.trim() : 'aucun adaptateur';

	}

	return `WebGL : ${glName} | WebGPU : ${gpu}`;

} ).catch( ( e ) => e.message );
console.log( 'Rendu du navigateur sans écran —', adapter );
await writeFile( new URL( './out/adapter.txt', import.meta.url ), String( adapter ) );

await browser.close();
server.close();
console.log( failures ? `${failures} erreur(s) de console.` : 'Aucune erreur de console.' );
process.exit( failures ? 1 : 0 );
