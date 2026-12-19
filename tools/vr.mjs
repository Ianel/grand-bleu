// Banc d'essai VR : le vrai jeu dans un Meta Quest 3 émulé (IWER, outil de développement de Meta,
// MIT, dans tools/node_modules ; le jeu ne le charge jamais). Ouvre une page, installe le casque
// émulé, entre en VR par le vrai bouton, puis donne la main au scénario.
// Usage : import { openVR } from './vr.mjs' (voir vrcheck.mjs).

import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const IWER = fileURLToPath( new URL( './node_modules/iwer/build/iwer.min.js', import.meta.url ) );

export async function openVR( { port = 8099, query = '', width = 1280, height = 720 } = {} ) {

	const server = await serve( port );
	const browser = await chromium.launch( {
		executablePath: '/usr/bin/google-chrome', headless: true,
		args: [ '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist' ]
	} );
	const page = await browser.newPage( { viewport: { width, height } } );
	const errors = [];
	page.on( 'console', ( m ) => { if ( m.type() === 'error' ) errors.push( m.text() ); } );
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	// Casque émulé installé avant les scripts du jeu (navigator.xr remplacé).
	await page.addInitScript( { path: IWER } );
	await page.addInitScript( () => {

		const device = new IWER.XRDevice( IWER.metaQuest3 );
		device.installRuntime( { forceInstall: true, polyfillLayers: true } );
		device.position.set( 0, 1.6, 0 );
		window.__xrDevice = device;

	} );
	await page.goto( `http://127.0.0.1:${port}/?debug=1&quality=low&backend=webgl${query}` );
	await page.evaluate( () => localStorage.setItem( 'grandbleu.warning', '1' ) );
	await page.waitForFunction( () => window.__ready === true, null, { timeout: 180000 } );
	// Émulateur seulement : sa couche XR rend dans le framebuffer par défaut (null), ce qu'un vrai
	// casque ne fait pas ; Three.js r187 attend un objet. On traite null comme l'écran (BACK).
	// Le jeu démarre en WebGL (chemin de repli de la VR), pour que la classe corrigée serve aussi
	// au renderer de la session.
	await page.evaluate( () => {

		const state = window.__game.engine.renderer.backend.state;
		const proto = Object.getPrototypeOf( state );
		const drawBuffers = proto.drawBuffers;
		proto.drawBuffers = function ( descriptor, fb ) {

			if ( fb === null || fb === undefined ) { this.gl.drawBuffers( [ this.gl.BACK ] ); return; }
			return drawBuffers.call( this, descriptor, fb );

		};

	} );

	const api = {
		page, browser, errors,
		G: ( f, arg ) => page.evaluate( f, arg ),
		/** Écran équipement puis « Entrer en VR » (le bouton est sur l'équipement). */
		async enter() {

			await page.locator( '[data-screen="home"] [data-go="world"]' ).click();
			await page.locator( '.card:not([disabled])' ).first().click();
			await page.waitForFunction( () => window.__game.screens.current === 'gear', null, { timeout: 60000 } ).catch( () => {} );
			await page.waitForSelector( '#vr-button:not([hidden])', { timeout: 20000 } );
			await page.locator( '#vr-button' ).click();
			await page.waitForFunction( () => window.__game.engine.renderer.xr.isPresenting, null, { timeout: 60000 } );

		},
		/** Manette : main 'left'|'right', bouton (trigger, squeeze, thumbstick, a-button…), valeur 0-1. */
		button: ( hand, id, value ) => page.evaluate( ( [ h, b, v ] ) => window.__xrDevice.controllers[ h ].updateButtonValue( b, v ), [ hand, id, value ] ),
		stick: ( hand, x, y ) => page.evaluate( ( [ h, ax, ay ] ) => window.__xrDevice.controllers[ h ].updateAxes( 'thumbstick', ax, ay ), [ hand, x, y ] ),
		/** Position d'une manette (repère du casque émulé, mètres). */
		move: ( hand, x, y, z ) => page.evaluate( ( [ h, px, py, pz ] ) => window.__xrDevice.controllers[ h ].position.set( px, py, pz ), [ hand, x, y, z ] ),
		head: ( x, y, z ) => page.evaluate( ( [ px, py, pz ] ) => window.__xrDevice.position.set( px, py, pz ), [ x, y, z ] ),
		async close() {

			await browser.close();
			server.close();

		}
	};
	return api;

}
