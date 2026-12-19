// Vérification des commandes dans le vrai jeu (outil de développement, jamais requis par le jeu).
// Usage : node tools/controls.mjs [webgpu|webgl|all]
// Lance le jeu sans saut d'accueil, clique sur « Plonger », puis presse chaque touche et mesure
// l'effet sur l'état du joueur (window.__game, exposé avec ?debug=1).

import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';

const PORT = 8092;
const which = process.argv[ 2 ] || 'all';
const backends = which === 'all' ? [ 'webgpu', 'webgl' ] : [ which ];

const server = await serve( PORT );
const browser = await chromium.launch( {
	executablePath: '/usr/bin/google-chrome',
	headless: true,
	args: [ '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist' ]
} );

let failures = 0;

for ( const backend of backends ) {

	console.log( `\n— ${backend} —` );
	const page = await browser.newPage( { viewport: { width: 1280, height: 720 } } );
	const errors = [];
	page.on( 'console', ( m ) => { if ( m.type() === 'error' ) errors.push( m.text() ); } );
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	await page.goto( `http://127.0.0.1:${PORT}/?debug=1&quality=low&pos=0,-4,-300&look=180,0` + ( backend === 'webgl' ? '&backend=webgl' : '' ) );
	await page.waitForFunction( () => window.__ready === true || /Erreur/.test( document.querySelector( '.status' )?.textContent || '' ), null, { timeout: 90000 } );

	const state = () => page.evaluate( () => {

		const g = window.__game;
		const p = g.engine.playerRig.position;
		return {
			x: p.x, y: p.y, z: p.z,
			yaw: g.controller.state.yaw, pitch: g.controller.state.pitch,
			speed: g.controller.state.speed, bcd: g.controller.state.diver.bcdGas,
			lamp: g.lighting.state.lampOn, enabled: g.input.enabled,
			overlay: ! document.getElementById( 'overlay' ).classList.contains( 'hidden' ),
			toast: document.getElementById( 'toast' )?.textContent || '',
			locked: document.pointerLockElement !== null
		};

	} );
	const check = ( name, ok, detail = '' ) => {

		console.log( `${ok ? 'OK   ' : 'ÉCHEC'} ${name}${detail ? ' — ' + detail : ''}` );
		if ( ! ok ) failures ++;

	};
	const hold = async ( keys, ms ) => {

		for ( const k of keys ) await page.keyboard.down( k );
		await page.waitForTimeout( ms );
		for ( const k of keys.slice().reverse() ) await page.keyboard.up( k );
		await page.waitForTimeout( 150 );

	};
	const moved = ( a, b ) => Math.hypot( b.x - a.x, b.z - a.z );
	// Direction du regard (horizontale) depuis le cap : yaw 0 regarde vers -z.
	const along = ( a, b ) => ( b.x - a.x ) * - Math.sin( a.yaw ) + ( b.z - a.z ) * - Math.cos( a.yaw );
	const side = ( a, b ) => ( b.x - a.x ) * Math.cos( a.yaw ) + ( b.z - a.z ) * - Math.sin( a.yaw );

	let s0 = await state();
	check( 'écran d\'accueil affiché, commandes inactives', s0.overlay && ! s0.enabled );
	await hold( [ 'KeyW' ], 600 );
	let s1 = await state();
	check( 'Z/W sans effet sur l\'accueil', moved( s0, s1 ) < 0.05, `${moved( s0, s1 ).toFixed( 2 )} m` );

	// Accueil → monde → équipement → avertissement (premier lancement) → mise à l'eau.
	await page.getByRole( 'button', { name: 'Nouvelle plongée' } ).click();
	await page.getByRole( 'button', { name: /Grande Barrière/ } ).click();
	await page.getByRole( 'button', { name: 'Se mettre à l\'eau' } ).click();
	const warn = page.getByRole( 'button', { name: 'J\'ai compris' } );
	if ( await warn.isVisible() ) await warn.click();
	await page.waitForTimeout( 500 );
	s0 = await state();
	check( 'écrans jusqu\'à « Se mettre à l\'eau » : jeu actif', ! s0.overlay && s0.enabled, s0.locked ? 'pointeur capturé' : 'pointeur non capturé (regard au glisser)' );

	const move = async ( name, keys, fn, min ) => {

		await page.waitForTimeout( 2500 ); // laisse le plongeur s'arrêter : mesures comparables
		const a = await state();
		await hold( keys, 1500 );
		const b = await state();
		const d = fn( a, b );
		check( name, d > min, `${d.toFixed( 2 )} m` );
		return b;

	};
	await move( 'Z / W : avancer', [ 'KeyW' ], along, 0.4 );
	await move( 'S : reculer', [ 'KeyS' ], ( a, b ) => - along( a, b ), 0.3 );
	await move( 'Q / A : gauche', [ 'KeyA' ], ( a, b ) => - side( a, b ), 0.3 );
	await move( 'D : droite', [ 'KeyD' ], side, 0.3 );
	await move( 'Flèche haut : avancer', [ 'ArrowUp' ], along, 0.4 );
	await move( 'Flèche bas : reculer', [ 'ArrowDown' ], ( a, b ) => - along( a, b ), 0.3 );
	await move( 'Flèche gauche', [ 'ArrowLeft' ], ( a, b ) => - side( a, b ), 0.3 );
	await move( 'Flèche droite', [ 'ArrowRight' ], side, 0.3 );
	await move( 'Espace : monter', [ 'Space' ], ( a, b ) => b.y - a.y, 0.2 );
	await move( 'C : descendre', [ 'KeyC' ], ( a, b ) => a.y - b.y, 0.2 );

	await page.waitForTimeout( 1500 );
	const a = await state();
	await hold( [ 'KeyW' ], 2000 );
	const walk = along( a, await state() );
	await page.waitForTimeout( 1500 );
	const b = await state();
	await hold( [ 'ShiftLeft', 'KeyW' ], 2000 );
	const run = along( b, await state() );
	check( 'Maj : sprint plus rapide', run > walk * 1.15, `${walk.toFixed( 2 )} m → ${run.toFixed( 2 )} m en 2 s` );

	let c = await state();
	await hold( [ 'KeyE' ], 800 );
	let d = await state();
	check( 'E : gonfler le gilet', d.bcd > c.bcd, `${( c.bcd * 1000 ).toFixed( 2 )} → ${( d.bcd * 1000 ).toFixed( 2 )} L` );
	check( 'E : message', /gonflage/.test( d.toast ), d.toast );
	await hold( [ 'KeyQ' ], 800 );
	c = await state();
	check( 'A (AZERTY) / Q : purger le gilet', c.bcd < d.bcd, `${( d.bcd * 1000 ).toFixed( 2 )} → ${( c.bcd * 1000 ).toFixed( 2 )} L` );

	c = await state();
	await page.keyboard.press( 'KeyF' );
	await page.waitForTimeout( 200 );
	d = await state();
	check( 'F : allumer la lampe', d.lamp !== c.lamp && /Lampe allumée/.test( d.toast ), d.toast );
	await page.keyboard.press( 'KeyF' );
	await page.waitForTimeout( 200 );
	d = await state();
	check( 'F : éteindre la lampe', d.lamp === c.lamp && /éteinte/.test( d.toast ), d.toast );

	// Carte : M ouvre, M ferme.
	await page.keyboard.press( 'KeyM' );
	await page.waitForTimeout( 300 );
	const mapOpen = await page.evaluate( () => document.getElementById( 'map' ).classList.contains( 'visible' ) );
	await page.keyboard.press( 'KeyM' );
	await page.waitForTimeout( 300 );
	const mapClosed = ! await page.evaluate( () => document.getElementById( 'map' ).classList.contains( 'visible' ) );
	check( 'M ouvre et ferme la carte', mapOpen && mapClosed, mapOpen ? ( mapClosed ? '' : 'reste ouverte' ) : 'ne s\'ouvre pas' );
	// Clavier AZERTY : la lettre M est sur la touche physique « Semicolon ».
	const azerty = await page.evaluate( async () => {

		const send = ( type ) => window.dispatchEvent( new KeyboardEvent( type, { code: 'Semicolon', key: 'm', bubbles: true } ) );
		const vis = () => document.getElementById( 'map' ).classList.contains( 'visible' );
		send( 'keydown' ); send( 'keyup' );
		await new Promise( ( r ) => setTimeout( r, 300 ) );
		const opened = vis();
		send( 'keydown' ); send( 'keyup' );
		await new Promise( ( r ) => setTimeout( r, 300 ) );
		return opened && ! vis();

	} );
	check( 'M sur clavier AZERTY ouvre et ferme la carte', azerty );

	// R : scooter en marche puis arrêté (2,5 m/s, visible devant soi).
	await page.keyboard.press( 'KeyR' );
	await page.waitForTimeout( 200 );
	const on = await page.evaluate( () => window.__game.controller.state.scooter && window.__game.scene.getObjectByName( 'scooter' ).visible );
	await page.keyboard.press( 'KeyR' );
	await page.waitForTimeout( 200 );
	const off = await page.evaluate( () => ! window.__game.controller.state.scooter );
	check( 'KeyR : scooter en marche puis arrêté', on && off );
	// Tab : le bras gauche amène l'ordinateur devant les yeux, puis le repose.
	const armY = () => page.evaluate( () => window.__game.scene.getObjectByName( 'wristComputer' ).parent.position.y );
	const y0 = await armY();
	await page.keyboard.press( 'Tab' );
	await page.waitForTimeout( 900 );
	const y1 = await armY();
	await page.keyboard.press( 'Tab' );
	await page.waitForTimeout( 900 );
	const y2 = await armY();
	check( 'Tab : ordinateur en gros plan puis reposé', y1 > y0 + 0.1 && Math.abs( y2 - y0 ) < 0.05, `bras ${y0.toFixed( 2 )} → ${y1.toFixed( 2 )} → ${y2.toFixed( 2 )} m` );
	// L : ouvre le carnet ; L le referme et la plongée reprend.
	await page.keyboard.press( 'KeyL' );
	await page.waitForTimeout( 400 );
	const lbOpen = await page.evaluate( () => window.__game.screens.current === 'logbook' && ! document.getElementById( 'overlay' ).classList.contains( 'hidden' ) );
	await page.keyboard.press( 'KeyL' );
	await page.waitForTimeout( 400 );
	const lbClosed = await page.evaluate( () => document.getElementById( 'overlay' ).classList.contains( 'hidden' ) && window.__game.input.enabled );
	check( 'KeyL : carnet ouvert puis refermé', lbOpen && lbClosed );
	await page.mouse.click( 640, 360 ); // reprendre la capture du pointeur
	await page.waitForTimeout( 300 );

	// Regard : glisser avec le bouton gauche (ou mouvement si le pointeur est capturé).
	await page.mouse.move( 640, 360 ); // placement (compte comme un regard si le pointeur est capturé)
	await page.waitForTimeout( 100 );
	c = await state();
	await page.mouse.down();
	for ( let i = 1; i <= 10; i ++ ) await page.mouse.move( 640 + i * 20, 360 + i * 8 );
	await page.mouse.up();
	await page.waitForTimeout( 200 );
	d = await state();
	check( 'souris : tourner la tête', Math.abs( d.yaw - c.yaw ) > 0.1 && Math.abs( d.pitch - c.pitch ) > 0.05,
		`cap ${( ( d.yaw - c.yaw ) * 57.3 ).toFixed( 0 )}°, tangage ${( ( d.pitch - c.pitch ) * 57.3 ).toFixed( 0 )}°` );

	await page.keyboard.press( 'Escape' );
	await page.waitForTimeout( 300 );
	d = await state();
	check( 'Échap : pause', d.overlay && ! d.enabled );
	const p0 = await state();
	await hold( [ 'KeyW' ], 600 );
	check( 'pause : plongeur figé, Z/W sans effet', moved( p0, await state() ) < 0.01 );
	await page.getByRole( 'button', { name: 'Reprendre' } ).click();
	await page.waitForTimeout( 300 );
	d = await state();
	check( '« Reprendre » : reprise', ! d.overlay && d.enabled );
	await move( 'Z / W après reprise', [ 'KeyW' ], along, 0.3 );

	check( 'aucune erreur de console', errors.length === 0, errors.slice( 0, 3 ).join( ' | ' ) );
	await page.close();

}

await browser.close();
server.close();
console.log( failures ? `\n${failures} échec(s).` : '\nToutes les commandes répondent.' );
process.exit( failures ? 1 : 0 );
