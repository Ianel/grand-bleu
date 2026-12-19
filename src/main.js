// Démarrage : écrans, chargement du monde en arrière-plan, puis boucle de plongée
// (accueil → monde → équipement → mise à l'eau → plongée → retour à bord → bilan).

import * as THREE from 'three/webgpu';
import { readParams } from './core/params.js';
import { Engine } from './core/engine.js';
import { Loop } from './core/loop.js';
import { Input } from './core/input.js';
import { DynamicScale } from './core/quality.js';
import { createDebugPanel } from './core/debug.js';
import { buildWorld } from './game/world.js';
import { water } from './ocean/waterMedium.js';
import { createGameSound } from './game/sound.js';
import { createDive } from './game/dive.js';
import { createController } from './player/controller.js';
import { createBreathing, updateBreathing } from './player/breathing.js';
import { createBody } from './player/body.js';
import { createWristComputer } from './player/wristComputer.js';
import { createScooter } from './player/scooter.js';
import { createReefContact } from './game/contact.js';
import { createObserver } from './game/observe.js';
import { openStore } from './game/store.js';
import { createLogbook } from './ui/logbook.js';
import { createVRButton } from './xr/session.js';
import { createXRControllers } from './xr/controllers.js';
import { createVRRig } from './xr/vrRig.js';
import { createComfort } from './xr/comfort.js';
import { createVRMenu } from './xr/vrMenu.js';
import { createFpsMeter } from './xr/fpsMeter.js';
import { createScreens, savedWorld } from './ui/screens.js';
import { createToast } from './ui/toast.js';
import { createPreferences } from './game/preferences.js';
import { CATALOG } from './worlds/catalog.js';

const params = readParams();
const available = CATALOG.filter( ( w ) => w.available ).map( ( w ) => w.id );
// Monde : celui de l'URL, sinon le dernier choisi, sinon le premier disponible.
const worldId = [ params.world, savedWorld(), available[ 0 ] ].find( ( id ) => available.includes( id ) );
if ( params.world && worldId !== params.world ) console.warn( `Monde inconnu « ${params.world} », chargement de ${worldId}.` );
const screens = createScreens( { worlds: CATALOG, loaded: worldId } );
const prefs = createPreferences( document.getElementById( 'overlay' ), params );
// Changer de monde : recharger la page sur ce monde (possible même pendant le chargement).
screens.on( 'switchWorld', ( id ) => {

	const q = new URLSearchParams( location.search );
	q.set( 'world', id );
	q.delete( 'pos' ); q.delete( 'look' ); // positions propres à l'ancien monde
	location.search = q.toString();

} );
const toast = createToast();
const fadeEl = document.createElement( 'div' );
fadeEl.id = 'fade';
document.body.appendChild( fadeEl );
const fade = ( v ) => { fadeEl.style.opacity = v; };

addEventListener( 'error', ( e ) => screens.status( 'Erreur : ' + e.message ) );
addEventListener( 'unhandledrejection', ( e ) => screens.status( 'Erreur : ' + ( e.reason && e.reason.message || e.reason ) ) );

async function main() {

	const worldUrl = new URL( `./worlds/${worldId}.js`, import.meta.url ).href;
	const world = ( await import( worldUrl ) ).default;

	screens.status( 'Initialisation du rendu…', 0.04 );
	const engine = await new Engine( { container: document.body, forceWebGL: params.backend === 'webgl' } ).init();
	const { scene, camera, playerRig } = engine;
	console.info( `Grand Bleu : backend ${engine.backendName}` );
	engine.renderer.domElement.setAttribute( 'role', 'img' );
	engine.renderer.domElement.setAttribute( 'aria-label', `Vue sous-marine — ${world.name}` );

	const sp = world.spawn;
	const p0 = params.pos || [ sp.x, sp.y, sp.z ];
	const look = params.look || [ sp.yaw, sp.pitch ];
	const W = await buildWorld( { engine, world, worldUrl, params, status: screens.status, p0, look } );
	const { hf, zones, features, residents, map, lighting, surface, particles, bubbles, boat, schools, animals } = W;

	// --- Joueur ---
	const loop = new Loop( engine, { freeze: params.freeze } );
	const input = new Input( document.body );
	const xr = { isPresenting: () => engine.renderer.xr.isPresenting };
	const camPos = new THREE.Vector3();
	const controller = createController( { rig: playerRig, camera, hf, colliders: zones, bounds: world.bounds, assist: params.assist, xr } );
	controller.setPose( p0[ 0 ], Math.max( Math.min( p0[ 1 ], 0.1 ), hf.height( p0[ 0 ], p0[ 2 ] ) + 0.8 ), p0[ 2 ], look[ 0 ], look[ 1 ] );
	lighting.setLamp( params.lamp || params.time === 'night' );
	const body = createBody( { camera, rig: playerRig } );
	const computer = createWristComputer( body.left );
	const readout = {};
	const scooter = createScooter( camera );
	let closeUp = false; // Tab : ordinateur en gros plan
	await W.warmup();

	// --- Respiration, bulles, son ---
	const breathing = createBreathing();
	const sound = createGameSound( W );
	breathing.onPhase = ( phase, duration ) => {

		if ( phase === 'exhale' && playerRig.position.y < - 0.3 ) bubbles.exhale( 14 + Math.round( breathing.effort * 14 ), duration );
		if ( sound.breath ) sound.breath.onPhase( phase, duration );

	};

	const dive = createDive( { engine, controller, W, fade, toast, prefs } );
	prefs.attach( { input, engine, audio: sound.audio, controller } );
	const contact = createReefContact( { W, dive, computer } );
	const store = await openStore();
	const observer = createObserver( { W, engine, body, store, toast } );
	const logbook = createLogbook( { overlay: document.getElementById( 'overlay' ), screens, store, sheets: world.species || {}, worldName: world.name } );

	// --- VR ---
	const xrControllers = createXRControllers( engine, input.intents, prefs.settings, () => {

		// Bouton Y : ouvre ou referme la pause (panneau dans l'espace).
		if ( screens.current === 'pause' && vrMenu.open ) play();
		else if ( dive.state.active && ! vrMenu.open && ! dive.busy ) { input.enabled = false; screens.show( 'pause' ); }

	} );
	const vrRig = createVRRig( { engine, body, lighting, computer, settings: prefs.settings } );
	const comfort = createComfort( camera );
	const fpsMeter = createFpsMeter( camera );
	// Réglages VR proposés sur le panneau de pause (le reste de l'écran Réglages n'y est pas).
	const VIGNETTE = [ 0, 0.25, 0.5, 0.75, 1 ];
	const vrMenu = createVRMenu( { engine, overlay: document.getElementById( 'overlay' ), extras: ( name ) => name !== 'pause' ? [] : [
		{ kind: 'text', text: 'Confort', small: true },
		{ kind: 'button', text: prefs.settings.vrTurn === 'snap' ? 'Rotation : par paliers' : 'Rotation : continue',
			action: () => prefs.change( 'vrTurn', prefs.settings.vrTurn === 'snap' ? 'smooth' : 'snap' ) },
		{ kind: 'button', text: `Vignettage : ${prefs.settings.vrVignette ? Math.round( prefs.settings.vrVignette * 100 ) + ' %' : 'jamais'}`,
			action: () => prefs.change( 'vrVignette', VIGNETTE[ ( VIGNETTE.indexOf( prefs.settings.vrVignette ) + 1 ) % VIGNETTE.length ] ) },
		{ kind: 'button', text: prefs.settings.vrSwim === 'both' ? 'Nage : bras et sticks' : 'Nage : sticks seulement',
			action: () => prefs.change( 'vrSwim', prefs.settings.vrSwim === 'both' ? 'sticks' : 'both' ) },
		{ kind: 'text', text: 'Affichage', small: true },
		{ kind: 'button', text: `Résolution : ${Math.round( prefs.settings.vrResolution * 100 )} % (prochaine entrée en VR)`,
			action: () => prefs.change( 'vrResolution', prefs.settings.vrResolution >= 0.99 ? 0.6 : Math.round( prefs.settings.vrResolution * 10 + 1 ) / 10 ) },
		{ kind: 'button', text: prefs.settings.vrFps ? 'Compteur d\'images : oui' : 'Compteur d\'images : non',
			action: () => prefs.change( 'vrFps', ! prefs.settings.vrFps ) }
	] } );
	screens.addVRButton( createVRButton( engine, {
		forceWebGL: params.xr === 'webgl',
		resolution: () => prefs.settings.vrResolution,
		onBeforeStart: () => { vrRig.start(); vrMenu.start(); },
		onStart: () => {

			input.xrActive = true;
			controller.state.comfortScale = prefs.comfort(); // houle réduite en VR
			camera.rotation.set( 0, 0, 0 );
			if ( ! dive.state.active ) startDive( screens.choices() );
			else play();

		},
		onEnd: () => {

			input.xrActive = false;
			vrRig.end();
			vrMenu.end();
			controller.state.comfortScale = prefs.comfort();
			if ( dive.state.active ) { input.enabled = false; screens.show( 'pause' ); }

		}
	} ) );

	// --- Boucle ---
	const dyn = new DynamicScale( engine, { enabled: ! params.freeze } );
	const debug = params.debug ? createDebugPanel( engine, () => ( {
		quality: W.qualityKey, scale: engine.renderScale.toFixed( 2 ),
		pos: `${playerRig.position.x.toFixed( 1 )}, ${playerRig.position.y.toFixed( 1 )}, ${playerRig.position.z.toFixed( 1 )}`,
		depth: controller.state.depth.toFixed( 1 ), speed: controller.state.speed.toFixed( 2 ),
		buoyancy: controller.state.buoyancy.toFixed( 1 ), bcd: ( controller.state.diver.bcdGas * 1000 ).toFixed( 1 ),
		zones: `${zones.stats.built} prêtes, ${zones.stats.queued + zones.stats.inFlight} en cours   worker ${zones.stats.workerMs.toFixed( 0 )} ms   construction ${zones.stats.buildMs.toFixed( 1 )} ms`,
		heap: performance.memory ? Math.round( performance.memory.usedJSHeapSize / 1048576 ) : 0
	} ) ) : null;

	let lastBcd = 0;
	// Retour visuel des commandes.
	function feedback( intents ) {

		if ( intents.bcd !== lastBcd && intents.bcd !== 0 ) toast( intents.bcd > 0 ? 'Gilet : gonflage' : 'Gilet : purge' );
		lastBcd = intents.bcd;

	}

	// Lieux nommés : annoncés discrètement à la première visite.
	const visited = new Set();
	let poiTimer = 0;
	function announce( dt ) {

		poiTimer += dt;
		if ( poiTimer < 0.5 || ! input.enabled ) return;
		poiTimer = 0;
		const pois = world.pois || [];
		for ( let i = 0; i < pois.length; i ++ ) {

			const p = pois[ i ];
			if ( Math.hypot( p.x - camPos.x, p.z - camPos.z ) >= 18 ) continue;
			if ( ! visited.has( p.id ) ) { visited.add( p.id ); toast( p.name, 3000 ); }
			dive.visit( p.id );

		}

	}

	const playerInfo = { x: 0, y: 0, z: 0, fx: 0, fz: - 1, speed: 0, lamp: 0, noise: 0 };
	const camDir = new THREE.Vector3();
	loop.add( { update( dt, t ) {

		const intents = input.poll();
		if ( input.xrActive ) xrControllers.update( dt );
		vrRig.update( dt, intents );
		comfort.update( dt, input.xrActive, prefs.settings.vrVignette, controller.state.speed, dt > 0 ? intents.look.dx / dt : 0 );
		vrMenu.update( dt, input.xrActive );
		// En jeu : clavier/souris actifs, ou VR sans panneau de menu ouvert.
		const playing = input.xrActive ? ! vrMenu.open : input.enabled;
		const free = playing && ! dive.busy;
		if ( free && intents.pressed.lamp ) {

			lighting.toggleLamp();
			toast( lighting.state.lampOn ? 'Lampe allumée' : 'Lampe éteinte' );

		}

		if ( free ) feedback( intents );
		if ( free && intents.pressed.computer ) closeUp = ! closeUp;
		if ( free && intents.pressed.scooter ) {

			controller.state.scooter = scooter.toggle();
			toast( scooter.on ? 'Scooter en marche' : 'Scooter arrêté' );

		}
		if ( intents.pressed.map && ! input.xrActive ) map.toggle( playerInfo, visited );
		if ( free && intents.pressed.photo && dive.state.active ) observer.requestPhoto( camera, controller.state.depth );
		if ( free && intents.pressed.logbook && ! input.xrActive ) openLogbook( true );

		// Menus et mise à l'eau : le plongeur ne nage pas (le monde continue de vivre).
		const pdt = free ? dt : 0;
		breathing.effort = controller.state.effort;
		if ( playing ) updateBreathing( breathing, dt );
		if ( dive.state.entry === 0 ) controller.update( pdt, t, intents, breathing.lung );
		camera.getWorldPosition( camPos );
		if ( playing ) dive.update( dt, intents, camPos );
		input.consume();

		surface.update( camPos );
		lighting.update();
		// Sous la voûte d'un tunnel : l'eau autour du plongeur n'est pas éclairée.
		water.enclosed.value += ( hf.enclosed( camPos.x, camPos.y, camPos.z ) * 0.92 - water.enclosed.value ) * ( dt > 0 ? Math.min( 1, dt * 3 ) : 1 );
		zones.update( camPos, dt );
		features.update( camPos, world.water.visibility * 1.6 );
		announce( dt );
		if ( ! input.enabled && map.open ) map.hide();
		map.update( dt, playerInfo, visited );
		contact.update( dt, controller.state );
		observer.update( dt, camera, dive.state.active && playing );
		residents.update( camPos );
		particles.update( camera );
		boat.update( t, camPos.y );
		bubbles.update( dt, controller.headPosition(), controller.rightVector() );
		playerInfo.x = camPos.x; playerInfo.y = camPos.y; playerInfo.z = camPos.z;
		camera.getWorldDirection( camDir );
		const hl = Math.hypot( camDir.x, camDir.z ) || 1;
		playerInfo.fx = camDir.x / hl; playerInfo.fz = camDir.z / hl;
		playerInfo.speed = controller.state.speed; playerInfo.lamp = lighting.state.lampOn ? 1 : 0;
		playerInfo.noise = controller.state.effort;
		schools.update( dt, playerInfo );
		animals.update( dt, playerInfo, world.water.visibility * 1.6 );
		sound.update( dt, camPos, camera );
		body.update( dt, closeUp && ! dive.busy, controller.state.speed * ( scooter.on ? 0.15 : 1 ), controller.state.pitch, input.xrActive );
		scooter.update( dt, controller.state.speed );
		sound.setScooter( scooter.on, controller.state.speed );
		computer.update( dt, dive.readout( readout ) );

	} } );
	loop.onFrame = ( dt, ms ) => {

		observer.afterRender();
		fpsMeter.update( input.xrActive && ( prefs.settings.vrFps || !! params.debug ), engine.renderer.xr.getFramebufferScaleFactor() );
		dyn.update( dt, loop.frameMs );
		if ( debug ) debug.frame( ms );

	};
	await loop.start();

	// --- Déroulé ---
	function play() {

		screens.hide();
		input.enabled = true;
		if ( ! input.xrActive ) input.lock(); // en VR : pas de pointeur à capturer
		sound.start();

	}

	let hintShown = false;
	function startDive( choices ) {

		W.setTime( choices.time );
		map.hide();
		closeUp = false;
		scooter.set( false );
		controller.state.scooter = false;
		body.setWetsuit( choices.wetsuit );
		dive.begin( choices, { pos: params.pos, look: params.look } );
		observer.begin( dive.state.record );
		play();
		if ( ! hintShown ) { hintShown = true; setTimeout( () => toast( 'M : carte du récif', 3000 ), ( params.pos ? 0 : 2600 ) + 2500 ); }

	}

	dive.state.onEnd = ( r ) => {

		input.enabled = false;
		if ( document.pointerLockElement ) document.exitPointerLock();
		map.hide();
		const names = new Map( ( world.pois || [] ).map( ( p ) => [ p.id, p.name ] ) );
		const sheets = world.species || {};
		screens.debrief( r, { poiNames: r.pois.map( ( id ) => names.get( id ) ), speciesNames: r.species.map( ( id ) => sheets[ id ].name ), newSpecies: ( r.newSpecies || [] ).length } );
		store.addDive( r );
		fade( 0 );

	};

	input.onPause = () => {

		input.enabled = false;
		screens.show( dive.state.active ? 'pause' : 'home' );

	};
	screens.on( 'dive', startDive );
	screens.on( 'resume', play );
	screens.on( 'end', () => dive.end( 'quit' ) );
	// Carnet : depuis la plongée (L), on y revient ; depuis un écran, on revient à cet écran.
	function openLogbook( fromDive ) {

		const from = screens.current;
		if ( fromDive ) { input.enabled = false; if ( document.pointerLockElement ) document.exitPointerLock(); }
		logbook.show( () => fromDive ? play() : screens.show( from ) );

	}
	addEventListener( 'keydown', ( e ) => {

		if ( ! logbook.open ) return;
		if ( e.code === 'Escape' || e.key.toLowerCase() === 'l' ) logbook.close();

	} );
	screens.on( 'logbook', () => openLogbook( false ) );
	screens.status( `Prêt — ${engine.backendName}, qualité ${ { low: 'basse', medium: 'moyenne', high: 'haute' }[ W.qualityKey ]}`, 1 );
	screens.setReady( true );
	if ( params.autostart ) {

		const c = screens.choices();
		startDive( { ...c, mode: params.mode || 'relax', wetsuit: params.suit ?? true, time: params.time } );

	}

	if ( params.debug ) window.__game = { engine, scene, zones, residents, features, animals, audio: sound.audio, map, controller, hf, THREE, lighting, input, schools, dive, screens, W, observer, store, computer, body, vrRig, vrMenu };
	window.__ready = true; // lu par tools/shots.mjs

}

main().catch( ( e ) => {

	console.error( e );
	screens.status( 'Erreur au démarrage : ' + e.message );

} );
