// Boucle complète de la phase 3, dans le vrai jeu : accueil → monde → équipement → mise à l'eau
// depuis le bateau → nage jusqu'à l'échelle → clic « remonter à bord » → bilan → nouvelle
// plongée en mode Réaliste → réserve d'air → panne d'air → fondu → bilan → carnet (sauvegardé).
// La panne d'air est accélérée (pression du bloc forcée) : 45 min réelles seraient trop longues.
// Usage : node tools/loop.mjs [webgpu|webgl|all]   (captures dans tools/out/loop/)

import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const which = process.argv[ 2 ] || 'webgpu';
const backends = which === 'all' ? [ 'webgpu', 'webgl' ] : [ which ];
const PORT = 8091;
const server = await serve( PORT );
await mkdir( new URL( './out/loop/', import.meta.url ), { recursive: true } );
const browser = await chromium.launch( {
	executablePath: '/usr/bin/google-chrome', headless: true,
	args: [ '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--ignore-gpu-blocklist' ]
} );
let failures = 0;
const check = ( name, ok, detail = '' ) => {

	console.log( `${ok ? 'OK   ' : 'ÉCHEC'} ${name}${detail ? ' — ' + detail : ''}` );
	if ( ! ok ) failures ++;

};

for ( const backend of backends ) {

	console.log( `\n— ${backend} —` );
	const page = await browser.newPage( { viewport: { width: 1280, height: 720 } } );
	const errors = [];
	page.on( 'console', ( m ) => { if ( m.type() === 'error' ) errors.push( m.text() ); } );
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	const shot = ( name ) => page.screenshot( { path: fileURLToPath( new URL( `./out/loop/${backend}-${name}.png`, import.meta.url ) ) } );
	await page.goto( `http://127.0.0.1:${PORT}/?debug=1&quality=low` + ( backend === 'webgl' ? '&backend=webgl' : '' ) );
	await page.evaluate( () => localStorage.clear() ); // premier lancement : avertissement attendu
	await page.reload();
	await shot( '1-accueil' );
	await page.waitForFunction( () => window.__ready === true, null, { timeout: 120000 } );
	const screen = () => page.evaluate( () => window.__game.screens.current + ( document.getElementById( 'overlay' ).classList.contains( 'hidden' ) ? ':caché' : '' ) );
	const g = ( fn ) => page.evaluate( fn );

	// 1. Accueil → monde → équipement (Détente, avec combinaison, jour) → avertissement.
	await page.getByRole( 'button', { name: 'Nouvelle plongée' } ).click();
	await page.getByRole( 'button', { name: /Grande Barrière/ } ).click();
	await page.getByRole( 'button', { name: /Détente/ } ).click();
	await shot( '2-equipement' );
	await page.getByRole( 'button', { name: 'Se mettre à l\'eau' } ).click();
	check( 'premier lancement : avertissement affiché', await screen() === 'warning' );
	await shot( '3-avertissement' );
	await page.getByRole( 'button', { name: 'J\'ai compris' } ).click();

	// 2. Bascule arrière depuis le bateau.
	const y0 = await g( () => window.__game.engine.playerRig.position.y );
	check( 'départ assis sur le bateau, hors de l\'eau', y0 > 0.8, `y = ${y0.toFixed( 2 )} m` );
	await page.waitForTimeout( 1100 );
	await shot( '4-bascule' );
	await page.waitForTimeout( 2500 );
	const after = await g( () => ( { y: window.__game.engine.playerRig.position.y, entry: window.__game.dive.state.entry } ) );
	check( 'après la bascule : dans l\'eau, commandes libres', after.y < 0 && after.entry === 0, `y = ${after.y.toFixed( 2 )} m` );
	await page.waitForTimeout( 1500 );
	await shot( '5-sous-l-eau' );

	// 3. Remonter à la surface près de l'échelle (téléportation : on teste le retour, pas la nage).
	await g( () => {

		const G = window.__game, b = G.scene.getObjectByName( 'boat' );
		b.updateMatrixWorld();
		const p = new G.THREE.Vector3( 0, 0, - 7.2 ).applyMatrix4( b.matrixWorld );
		G.controller.setPose( p.x, - 0.2, p.z, 0, 0 );

	} );
	await page.waitForTimeout( 1200 );
	const toastNear = await g( () => document.getElementById( 'toast' ).textContent );
	check( 'près de l\'échelle : invitation à remonter à bord', /remonter à bord/.test( toastNear ), toastNear );
	await shot( '6-echelle' );
	await page.mouse.down(); await page.mouse.up();
	await page.waitForTimeout( 600 );
	check( 'clic gauche : bilan', await screen() === 'debrief' );
	const stats = await g( () => document.querySelector( '.stats' ).innerText );
	check( 'bilan : durée, profondeur, distance', /Durée/.test( stats ) && /Profondeur max/.test( stats ) && /Distance/.test( stats ) );
	await shot( '7-bilan' );

	// 4. Nouvelle plongée en mode Réaliste ; réserve puis panne d'air (accélérées).
	await page.getByRole( 'button', { name: 'Nouvelle plongée' } ).click();
	check( '« Nouvelle plongée » : écran d\'équipement', await screen() === 'gear' );
	await page.getByRole( 'button', { name: /Réaliste/ } ).click();
	await page.getByRole( 'button', { name: 'Se mettre à l\'eau' } ).click();
	check( 'avertissement non répété', await screen() !== 'warning' );
	await page.waitForTimeout( 4500 );
	await g( () => { window.__game.dive.state.tank.pressure = 50; } );
	await page.waitForTimeout( 1500 );
	const toastReserve = await g( () => document.getElementById( 'toast' ).textContent );
	check( 'réserve d\'air signalée', /Réserve/.test( toastReserve ), toastReserve );
	await g( () => { window.__game.dive.state.tank.pressure = 0.0001; } );
	await page.waitForTimeout( 1500 );
	const black = await g( () => Number( document.getElementById( 'fade' ).style.opacity ) );
	check( 'panne d\'air : fondu au noir', black > 0.2, `opacité ${black.toFixed( 2 )}` );
	await page.waitForTimeout( 2500 );
	check( 'panne d\'air : bilan', await screen() === 'debrief' );
	const reason = await g( () => document.querySelector( '.end-reason' ).textContent );
	check( 'bilan : raison « panne d\'air »', /Panne d'air/.test( reason ), reason );
	await shot( '8-bilan-air' );
	await page.getByRole( 'button', { name: 'Accueil' } ).click();
	check( '« Accueil » : écran d\'accueil', await screen() === 'home' );

	// 5. Carnet : les deux plongées sont enregistrées, et le restent après rechargement (IndexedDB).
	const divesInLogbook = async () => {

		await page.getByRole( 'button', { name: 'Carnet' } ).first().click();
		await page.getByRole( 'button', { name: 'Plongées' } ).click();
		await page.waitForTimeout( 300 );
		return g( () => document.querySelectorAll( '.dive-list li' ).length );

	};
	check( 'carnet : 2 plongées enregistrées', await divesInLogbook() === 2 );
	await shot( '9-carnet' );
	await page.reload();
	await page.waitForFunction( () => window.__ready === true, null, { timeout: 120000 } );
	check( 'carnet : toujours là après rechargement', await divesInLogbook() === 2 );

	// 6. Changer de monde : Caraïbes. La page se recharge sur ce monde et rouvre l'équipement.
	await page.getByRole( 'button', { name: 'Fermer' } ).click();
	await page.getByRole( 'button', { name: 'Nouvelle plongée' } ).click();
	await page.getByRole( 'button', { name: /Caraïbes/ } ).click();
	await page.waitForURL( /world=caribbean/ );
	await page.waitForFunction( () => window.__ready === true, null, { timeout: 120000 } );
	const title = await g( () => document.querySelector( '.gear-title' ).textContent );
	check( 'Caraïbes : équipement rouvert après rechargement', await screen() === 'gear' && /Caraïbes/.test( title ), title );
	await page.getByRole( 'button', { name: 'Se mettre à l\'eau' } ).click();
	await page.waitForTimeout( 4000 );
	const car = await g( () => ( { id: window.__game.W.world.id, y: window.__game.engine.playerRig.position.y } ) );
	check( 'Caraïbes : mise à l\'eau depuis le bateau', car.id === 'caribbean' && car.y < 0, `${car.id}, y = ${car.y.toFixed( 2 )} m` );
	await shot( '10-caraibes' );
	// Sans « world= » dans l'adresse : le dernier monde choisi est rechargé.
	await page.goto( `http://127.0.0.1:${PORT}/?debug=1&quality=low` + ( backend === 'webgl' ? '&backend=webgl' : '' ) );
	await page.waitForFunction( () => window.__ready === true, null, { timeout: 120000 } );
	check( 'Caraïbes : dernier monde choisi gardé', await g( () => window.__game.W.world.id ) === 'caribbean' );

	check( 'aucune erreur de console', errors.length === 0, errors.slice( 0, 3 ).join( ' | ' ) );
	await page.close();

}

await browser.close();
server.close();
console.log( failures ? `\n${failures} échec(s).` : '\nBoucle complète réussie.' );
process.exit( failures ? 1 : 0 );
