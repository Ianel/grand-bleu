// Vérifie la VR dans un Quest 3 émulé (IWER) : session, gants sur les manettes, lampe dans la
// main droite, nage par gestes, rotation par paliers autour de la tête, vignettage, ordinateur.
// Usage : node tools/vrcheck.mjs
import { openVR } from './vr.mjs';

const vr = await openVR();
const results = [];
const check = ( name, ok, info = '' ) => { results.push( ok ); console.log( `${ok ? 'OK ' : 'ÉCHEC'}  ${name}${info ? '  — ' + info : ''}` ); };
const G = vr.G;
const state = () => G( () => {

	const g = window.__game, rig = g.engine.playerRig, c = g.engine.camera;
	const p = c.getWorldPosition( rig.position.clone() );
	return { rig: rig.position.toArray(), head: p.toArray(), yaw: g.controller.state.yaw, speed: g.controller.state.speed,
		thrust: { ...g.input.intents.thrust } };

} );

await vr.enter();
await vr.page.waitForTimeout( 3000 );
check( 'session VR ouverte (repli WebGL attendu sans XRGPUBinding)', await G( () => window.__game.engine.renderer.xr.isPresenting ), await G( () => window.__game.engine.backendName ) );

const att = await G( () => {

	const g = window.__game, arms = g.engine.camera.getObjectByName( 'arms' );
	const lamp = g.lighting.lamp;
	const parents = [];
	g.engine.playerRig.traverse( ( o ) => { if ( o.name === 'wristComputer' ) parents.push( o.parent.parent?.type ); } );
	return { armsLeft: arms ? arms.children.length : - 1, lampOnCamera: lamp.parent === g.engine.camera };

} );
check( 'gants accrochés aux manettes (plus sur la caméra)', att.armsLeft === 0, `bras restés sur la caméra : ${att.armsLeft}` );
check( 'lampe dans la main droite', ! att.lampOnCamera );

// Nage par gestes : main droite fermée, tirée de -0,55 à -0,05 m (vers soi) en 0,35 s, trois fois.
await G( () => window.__game.controller.setPose( ...window.__game.engine.playerRig.position.toArray(), 0, 0 ) );
await vr.page.waitForTimeout( 1500 );
const a = await state();
let peak = 0;
for ( let s = 0; s < 3; s ++ ) {

	await vr.button( 'right', 'squeeze', 1 );
	for ( let i = 0; i <= 10; i ++ ) {

		await vr.move( 'right', 0.25, 1.3, - 0.55 + i * 0.05 );
		await vr.page.waitForTimeout( 35 );
		const t = ( await state() ).thrust;
		peak = Math.min( peak, t.z );

	}

	await vr.button( 'right', 'squeeze', 0 );
	for ( let i = 0; i <= 10; i ++ ) { await vr.move( 'right', 0.25, 1.3, - 0.05 - i * 0.05 ); await vr.page.waitForTimeout( 35 ); }

}

await vr.page.waitForTimeout( 300 );
const b = await state();
const dz = b.rig[ 2 ] - a.rig[ 2 ];
check( 'brasse : tirer la main vers soi fait avancer (−z)', dz < - 0.3 && peak < - 0.5, `poussée max ${peak.toFixed( 2 )} m/s², déplacement z ${dz.toFixed( 2 )} m` );

// Main ouverte : aucun déplacement dû au geste.
const c0 = await state();
for ( let i = 0; i <= 10; i ++ ) { await vr.move( 'right', 0.25, 1.3, - 0.55 + i * 0.05 ); await vr.page.waitForTimeout( 35 ); }
const c1 = await state();
check( 'main ouverte : pas de poussée', Math.abs( c1.thrust.z ) < 0.05 && Math.abs( c0.thrust.z ) < 0.05 );

// Rotation par paliers : la tête reste en place.
await vr.head( 0.4, 1.6, 0.3 ); // tête décalée du centre de l'espace de jeu
await vr.page.waitForTimeout( 2000 );
const d0 = await state();
await vr.stick( 'right', 1, 0 );
await vr.page.waitForTimeout( 300 );
await vr.stick( 'right', 0, 0 );
await vr.page.waitForTimeout( 300 );
const d1 = await state();
const dyaw = ( d1.yaw - d0.yaw ) * 180 / Math.PI;
const headMove = Math.hypot( d1.head[ 0 ] - d0.head[ 0 ], d1.head[ 2 ] - d0.head[ 2 ] );
check( 'rotation par paliers de 30°', Math.abs( Math.abs( dyaw ) - 30 ) < 0.5, `${dyaw.toFixed( 1 )}°` );
check( 'la rotation se fait autour de la tête', headMove < 0.15, `la tête a bougé de ${headMove.toFixed( 2 )} m (dérive comprise)` );

// Vignettage pendant le déplacement.
await vr.stick( 'left', 0, - 1 );
await vr.page.waitForTimeout( 2500 );
const vig = await G( () => {

	let ring = null;
	window.__game.engine.camera.traverse( ( o ) => { if ( o.material && o.material.opacityNode && o.renderOrder === 1000 ) ring = o; } );
	return ring ? { visible: ring.visible } : null;

} );
await vr.stick( 'left', 0, 0 );
check( 'vignettage actif pendant la nage', !! vig && vig.visible );
await vr.page.screenshot( { path: 'out/vr-nage.png' } );

// Ordinateur : main gauche levée devant les yeux, écran vers le visage.
await vr.head( 0, 1.6, 0 );
await G( () => {

	// Poignet tourné (dos de la main vers le haut) et incliné vers le visage.
	const T = window.__game.THREE, q = new T.Quaternion().setFromEuler( new T.Euler( 0.8, 0, - Math.PI / 2, 'XYZ' ) );
	const d = window.__xrDevice.controllers.left;
	d.position.set( - 0.05, 1.4, - 0.28 );
	d.quaternion.set( q.x, q.y, q.z, q.w );

} );
await vr.page.waitForTimeout( 1500 );
const scale = await G( () => window.__game.computer.group.scale.x );
await vr.page.screenshot( { path: 'out/vr-poignet.png' } );
check( 'ordinateur : grossit quand on le regarde', scale > 1.4, `échelle ${scale.toFixed( 2 )}` );

// Menu dans l'espace : Y ouvre la pause ; viser « Reprendre » et appuyer sur la gâchette.
await vr.button( 'left', 'y-button', 1 ); await vr.page.waitForTimeout( 300 ); await vr.button( 'left', 'y-button', 0 );
await vr.page.waitForTimeout( 800 );
const menu = await G( () => ( { open: window.__game.vrMenu.open, screen: window.__game.screens.current, labels: window.__game.vrMenu.items.filter( ( i ) => i.kind === 'button' ).map( ( i ) => i.text ) } ) );
check( 'Y ouvre la pause en panneau VR', menu.open && menu.screen === 'pause', menu.labels.join( ' / ' ) );
await vr.page.screenshot( { path: 'out/vr-menu.png' } );
async function aimAt( label ) {

	return G( ( text ) => {

		const g = window.__game, T = g.THREE, m = g.vrMenu, it = m.items.find( ( i ) => i.text === text );
		if ( ! it || ! it.rect ) return false;
		const { W, H, SIZE } = m.pixels;
		const px = it.rect[ 0 ] + it.rect[ 2 ] / 2, py = it.rect[ 1 ] + it.rect[ 3 ] / 2;
		const target = m.panel.localToWorld( new T.Vector3( ( px - W / 2 ) / W * SIZE, ( H / 2 - py ) / H * SIZE * H / W, 0 ) );
		g.engine.playerRig.worldToLocal( target );
		// Repère du casque émulé = repère du rig décalé (espace « local » : origine à la tête).
		const dev = window.__xrDevice.position, cam = g.engine.camera.position;
		target.x += dev.x - cam.x; target.y += dev.y - cam.y; target.z += dev.z - cam.z;
		const eye = new T.Vector3( dev.x + 0.2, dev.y - 0.2, dev.z - 0.2 );
		const q = new T.Quaternion().setFromRotationMatrix( new T.Matrix4().lookAt( eye, target, new T.Vector3( 0, 1, 0 ) ) );
		const d = window.__xrDevice.controllers.right;
		d.position.set( eye.x, eye.y, eye.z ); d.quaternion.set( q.x, q.y, q.z, q.w );
		return true;

	}, label );

}
const vigLabel = ( await G( () => window.__game.vrMenu.items.find( ( i ) => i.text.startsWith( 'Vignettage' ) )?.text ) ) || '';
await aimAt( vigLabel );
await vr.page.waitForTimeout( 400 );
await vr.button( 'right', 'trigger', 1 ); await vr.page.waitForTimeout( 200 ); await vr.button( 'right', 'trigger', 0 );
await vr.page.waitForTimeout( 800 );
const v2 = await G( () => window.__game.vrMenu.items.find( ( i ) => i.text.startsWith( 'Vignettage' ) )?.text );
check( 'réglage VR changé depuis le panneau', v2 && v2 !== vigLabel, `${vigLabel} → ${v2}` );
await aimAt( 'Reprendre' );
await vr.page.waitForTimeout( 400 );
await vr.button( 'right', 'trigger', 1 ); await vr.page.waitForTimeout( 200 ); await vr.button( 'right', 'trigger', 0 );
await vr.page.waitForTimeout( 800 );
check( '« Reprendre » visé à la gâchette referme le panneau', await G( () => ! window.__game.vrMenu.open ) );
await G( () => localStorage.removeItem( 'grandbleu.settings' ) );

// Fin de plongée depuis le panneau : le bilan s'affiche dans l'espace.
await vr.button( 'left', 'y-button', 1 ); await vr.page.waitForTimeout( 300 ); await vr.button( 'left', 'y-button', 0 );
await vr.page.waitForTimeout( 800 );
await aimAt( 'Terminer la plongée' );
await vr.page.waitForTimeout( 400 );
await vr.button( 'right', 'trigger', 1 ); await vr.page.waitForTimeout( 200 ); await vr.button( 'right', 'trigger', 0 );
await vr.page.waitForFunction( () => window.__game.screens.current === 'debrief', null, { timeout: 30000 } ).catch( () => {} );
await vr.page.waitForTimeout( 1500 );
const deb = await G( () => ( { open: window.__game.vrMenu.open, screen: window.__game.screens.current, n: window.__game.vrMenu.items.length } ) );
check( 'bilan affiché sur un panneau VR', deb.open && deb.screen === 'debrief', `${deb.n} éléments` );
await vr.page.screenshot( { path: 'out/vr-bilan.png' } );

const fps = await G( () => { let p = null; window.__game.engine.camera.traverse( ( o ) => { if ( o.renderOrder === 1003 ) p = o; } ); return { shown: !! p && p.visible, scale: window.__game.engine.renderer.xr.getFramebufferScaleFactor() }; } );
check( 'compteur d\'images visible (debug) ; résolution VR 80 % par défaut', fps.shown && Math.abs( fps.scale - 0.8 ) < 1e-6, `échelle ${fps.scale}` );
check( 'aucune erreur de console', vr.errors.length === 0, vr.errors.slice( 0, 3 ).join( ' | ' ) );
await vr.close();
const fails = results.filter( ( r ) => ! r ).length;
console.log( fails ? `${fails} échec(s)` : 'Tout est bon.' );
process.exit( fails ? 1 : 0 );
