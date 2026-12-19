// Écran Réglages, dans le vrai jeu : ouverture au clavier, champ de vision, sensibilité, inversion,
// volumes, mouvements réduits, taille du texte, réaffectation d'une touche (et effet en plongée),
// persistance après rechargement, retour à l'écran d'origine, aucune erreur de console.
// Usage : node tools/settings.mjs [webgpu|webgl]   (captures dans tools/out/settings/)

import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const backend = process.argv[ 2 ] || 'webgpu';
const PORT = 8092;
const server = await serve( PORT );
await mkdir( new URL( './out/settings/', import.meta.url ), { recursive: true } );
const browser = await chromium.launch( {
	executablePath: '/usr/bin/google-chrome', headless: true,
	args: [ '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist' ]
} );
let failures = 0;
const check = ( name, ok, detail = '' ) => {

	console.log( `${ok ? 'OK   ' : 'ÉCHEC'} ${name}${detail ? ' — ' + detail : ''}` );
	if ( ! ok ) failures ++;

};

const page = await browser.newPage( { viewport: { width: 1280, height: 720 } } );
const errors = [];
page.on( 'console', ( m ) => { if ( m.type() === 'error' ) errors.push( m.text() ); } );
page.on( 'pageerror', ( e ) => errors.push( e.message ) );
const shot = ( name ) => page.screenshot( { path: fileURLToPath( new URL( `./out/settings/${backend}-${name}.png`, import.meta.url ) ) } );
const url = `http://127.0.0.1:${PORT}/?debug=1&quality=low` + ( backend === 'webgl' ? '&backend=webgl' : '' );
await page.goto( url );
await page.evaluate( () => { localStorage.clear(); localStorage.setItem( 'grandbleu.warning', '1' ); } );
await page.reload();
await page.waitForFunction( () => window.__ready, null, { timeout: 180000 } );
const G = ( f ) => page.evaluate( f );

// Accueil → Réglages, au clavier seulement (Tab jusqu'au bouton, Entrée).
let reached = false;
for ( let k = 0; k < 6 && ! reached; k ++ ) {

	await page.keyboard.press( 'Tab' );
	reached = await G( () => document.activeElement && document.activeElement.dataset.act === 'settings' );

}

check( 'Réglages atteint au clavier', reached );
await page.keyboard.press( 'Enter' );
check( 'écran Réglages affiché', await G( () => ! document.querySelector( '[data-screen="settings"]' ).hidden ) );
await shot( '1-reglages' );

// Champ de vision.
await page.locator( 'input[data-setting="fov"]' ).fill( '85' );
check( 'champ de vision appliqué à la caméra', await G( () => window.__game.engine.camera.fov === 85 ) );
// Sensibilité, inversion.
await page.locator( 'input[data-setting="sensitivity"]' ).fill( '2' );
await page.locator( 'input[data-setting="invertY"]' ).check();
check( 'sensibilité et inversion appliquées', await G( () => window.__game.input.lookScale === 2 && window.__game.input.invertY === true ) );
// Volumes (le contexte audio n'existe qu'après un geste : on vérifie la valeur gardée).
await page.locator( 'input[data-setting="volume.breathing"]' ).fill( '0.3' );
check( 'volume respiration gardé', await G( () => Math.abs( window.__game.audio.volumes.breathing - 0.3 ) < 1e-6 ) );
// Mouvements réduits : houle atténuée.
await page.locator( 'input[data-setting="reduceMotion"]' ).check();
check( 'mouvements réduits : houle atténuée', await G( () => window.__game.controller.state.comfortScale === 0.3 ) );
// Taille du texte.
await page.locator( '[data-setting="textSize"] input[value="1.3"]' ).check( { force: true } );
check( 'taille du texte', await G( () => getComputedStyle( document.documentElement ).getPropertyValue( '--ui-scale' ).trim() === '1.3' ) );
await shot( '2-grand-texte' );

// Touche : lampe sur G.
await page.locator( 'details.bindings-box summary' ).click();
await page.locator( '[data-bind="lamp"]' ).click();
await page.keyboard.press( 'KeyG' );
check( 'lampe affectée à G', ( await page.locator( '[data-bind="lamp"]' ).textContent() ).trim() === 'G' );
await shot( '3-touches' );

// Persistance : rechargement.
await page.reload();
await page.waitForFunction( () => window.__ready, null, { timeout: 180000 } );
check( 'réglages gardés après rechargement', await G( () => {

	const s = JSON.parse( localStorage.getItem( 'grandbleu.settings' ) );
	return s.fov === 85 && s.sensitivity === 2 && s.invertY && s.reduceMotion && s.textSize === 1.3 && s.bindings.lamp[ 0 ] === 'KeyG' && window.__game.engine.camera.fov === 85;

} ) );

// En plongée : G allume la lampe, F ne fait plus rien ; pause → Réglages → retour à la pause.
await page.locator( '[data-screen="home"] [data-go="world"]' ).click();
await page.locator( '[data-world="great-barrier-reef"]' ).click();
await page.locator( '[data-act="dive"]' ).click();
await page.waitForFunction( () => window.__game.dive.state.active && window.__game.dive.state.entry === 0, null, { timeout: 30000 } );
check( 'mouvements réduits : mise à l\'eau sans bascule', true );
await page.waitForTimeout( 2500 );
const lamp = () => G( () => window.__game.lighting.state.lampOn );
const before = await lamp();
await page.keyboard.press( 'KeyF' );
await page.waitForTimeout( 300 );
const afterF = await lamp();
await page.keyboard.press( 'KeyG' );
await page.waitForTimeout( 300 );
const afterG = await lamp();
check( 'G bascule la lampe, F non', afterF === before && afterG !== before, `${before} → F ${afterF} → G ${afterG}` );
// Pause par Échap, comme un joueur (libère d'abord le pointeur capturé).
await page.keyboard.press( 'Escape' );
await page.waitForFunction( () => window.__game.screens.current === 'pause' && ! document.pointerLockElement, null, { timeout: 5000 } );
await page.locator( '[data-screen="pause"] [data-act="settings"]' ).click();
await page.locator( '[data-act="settings-back"]' ).click();
check( 'retour de Réglages à la pause', await G( () => window.__game.screens.current === 'pause' ) );
await shot( '4-pause' );

check( 'aucune erreur de console', errors.length === 0, errors.slice( 0, 3 ).join( ' | ' ) );
await browser.close();
server.close();
console.log( failures ? `\n${failures} échec(s).` : '\nRéglages : tout est bon.' );
process.exit( failures ? 1 : 0 );
