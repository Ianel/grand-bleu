// Démarrage : écrans, chargement du monde en arrière-plan, puis boucle de plongée
// (accueil → monde → équipement → mise à l'eau → plongée → retour à bord → bilan).

import * as THREE from 'three/webgpu';
import { readParams } from './core/params.js';
import { Engine } from './core/engine.js';
import { Loop } from './core/loop.js';
import { Input } from './core/input.js';
import { DynamicScale } from './core/quality.js';
import { createDebugPanel } from './core/debug.js';
import { setTimeOfDay } from './ocean/waterMedium.js';
import { buildWorld } from './game/world.js';
import { createGameSound } from './game/sound.js';
import { createDive } from './game/dive.js';
import { createController } from './player/controller.js';
import { createBreathing, updateBreathing } from './player/breathing.js';
import { createBody } from './player/body.js';
import { createWristComputer } from './player/wristComputer.js';
import { createScooter } from './player/scooter.js';
import { createVRButton } from './xr/session.js';
import { createXRControllers } from './xr/controllers.js';
import { createScreens } from './ui/screens.js';
import { createToast } from './ui/toast.js';
import { CATALOG } from './worlds/catalog.js';

const params = readParams();
const screens = createScreens( { worlds: CATALOG } );
const toast = createToast();
const fadeEl = document.createElement( 'div' );
fadeEl.id = 'fade';
document.body.appendChild( fadeEl );
const fade = ( v ) => { fadeEl.style.opacity = v; };

addEventListener( 'error', ( e ) => screens.status( 'Erreur : ' + e.message ) );
addEventListener( 'unhandledrejection', ( e ) => screens.status( 'Erreur : ' + ( e.reason && e.reason.message || e.reason ) ) );

async function main() {

	const available = CATALOG.filter( ( w ) => w.available ).map( ( w ) => w.id );
	const worldId = available.includes( params.world ) ? params.world : available[ 0 ];
	if ( worldId !== params.world ) console.warn( `Monde inconnu « ${params.world} », chargement de ${worldId}.` );
	const worldUrl = new URL( `./worlds/${worldId}.js`, import.meta.url ).href;
	const world = ( await import( worldUrl ) ).default;

	screens.status( 'Initialisation du rendu…' );
	const engine = await new Engine( { container: document.body, forceWebGL: params.backend === 'webgl' } ).init();
	const { scene, camera, playerRig } = engine;
	console.info( `Grand Bleu : backend ${engine.backendName}` );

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
	const touch = { type: null, fresh: false };
	let touchTimer = 0, scratchTimer = 0;
	const scratchEl = document.createElement( 'div' );
	scratchEl.id = 'scratch';
	document.body.appendChild( scratchEl );
	let closeUp = false; // Tab : ordinateur en gros plan
	await W.warmup();

	// --- Respiration, bulles, son ---
	const breathing = createBreathing();
	const sound = createGameSound( W );
	breathing.onPhase = ( phase, duration ) => {

		if ( phase === 'exhale' && playerRig.position.y < - 0.3 ) bubbles.exhale( 14 + Math.round( breathing.effort * 14 ), duration );
		if ( sound.breath ) sound.breath.onPhase( phase, duration );

	};

	const dive = createDive( { engine, controller, W, fade, toast } );

	// --- VR ---
	const xrControllers = createXRControllers( engine, input.intents );
	screens.addVRButton( createVRButton( engine, {
		forceWebGL: params.xr === 'webgl',
		onStart: () => {

			input.xrActive = true;
			controller.state.comfortScale = 0.3; // houle réduite en VR
			camera.rotation.set( 0, 0, 0 );
			if ( ! dive.state.active ) startDive( screens.choices() );
			else play();

		},
		onEnd: () => {

			input.xrActive = false;
			controller.state.comfortScale = 1;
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
	const LATER = { photo: 'Appareil photo', logbook: 'Carnet' };
	// Retour visuel des commandes (et annonce de celles pas encore prêtes).
	function feedback( intents ) {

		if ( intents.bcd !== lastBcd && intents.bcd !== 0 ) toast( intents.bcd > 0 ? 'Gilet : gonflage' : 'Gilet : purge' );
		lastBcd = intents.bcd;
		for ( const k in LATER ) if ( intents.pressed[ k ] ) toast( `${LATER[ k ]} : bientôt` );

	}

	// Lieux nommés : annoncés discrètement à la première visite.
	let coralWarn = 0; // rappel « ne pas toucher le corail » sur l'ordinateur, au plus toutes les 30 s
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
		if ( input.xrActive ) xrControllers.update();
		const free = ( input.enabled || input.xrActive ) && ! dive.busy;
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

		// Menus et mise à l'eau : le plongeur ne nage pas (le monde continue de vivre).
		const pdt = free ? dt : 0;
		breathing.effort = controller.state.effort;
		if ( input.enabled || input.xrActive ) updateBreathing( breathing, dt );
		if ( dive.state.entry === 0 ) controller.update( pdt, t, intents, breathing.lung );
		camera.getWorldPosition( camPos );
		if ( input.enabled || input.xrActive ) dive.update( dt, intents, camPos );
		input.consume();

		surface.update( camPos );
		lighting.update();
		zones.update( camPos, dt );
		features.update( camPos, world.water.visibility * 1.6 );
		announce( dt );
		if ( ! input.enabled && map.open ) map.hide();
		map.update( dt, playerInfo, visited );
		// Contact avec le récif : corail abîmé, rappel discret, égratignure sans combinaison.
		touchTimer -= dt; scratchTimer -= dt; coralWarn -= dt;
		if ( controller.state.coralContact && touchTimer <= 0 && dive.state.active ) {

			touchTimer = 0.4;
			const c = controller.state.contact;
			W.damage.touch( c[ 0 ], c[ 1 ], c[ 2 ], touch );
			if ( touch.type ) {

				if ( touch.fresh ) dive.state.record.coral ++;
				if ( coralWarn <= 0 ) { coralWarn = 30; computer.remind( 'Corail : distance !' ); }
				if ( ! dive.state.choices.wetsuit && scratchTimer <= 0 ) {

					scratchTimer = 2;
					scratchEl.classList.remove( 'on' );
					void scratchEl.offsetWidth; // relance l'animation
					scratchEl.classList.add( 'on' );
					computer.remind( 'Égratignure', 3 );

				}

			}

		}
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

		dyn.update( dt, loop.frameMs );
		if ( debug ) debug.frame( ms );

	};
	await loop.start();

	// --- Déroulé ---
	function play() {

		screens.hide();
		input.enabled = true;
		input.lock();
		sound.start();

	}

	let hintShown = false;
	function startDive( choices ) {

		setTimeOfDay( world.light, choices.time );
		lighting.setLamp( choices.time === 'night' );
		map.hide();
		closeUp = false;
		scooter.set( false );
		controller.state.scooter = false;
		body.setWetsuit( choices.wetsuit );
		dive.begin( choices, { pos: params.pos, look: params.look } );
		play();
		if ( ! hintShown ) { hintShown = true; setTimeout( () => toast( 'M : carte du récif', 3000 ), ( params.pos ? 0 : 2600 ) + 2500 ); }

	}

	dive.state.onEnd = ( r ) => {

		input.enabled = false;
		if ( document.pointerLockElement ) document.exitPointerLock();
		map.hide();
		const names = new Map( ( world.pois || [] ).map( ( p ) => [ p.id, p.name ] ) );
		screens.debrief( r, { poiNames: r.pois.map( ( id ) => names.get( id ) ), speciesNames: [], newSpecies: 0 } );
		fade( 0 );

	};

	input.onPause = () => {

		input.enabled = false;
		screens.show( dive.state.active ? 'pause' : 'home' );

	};
	screens.on( 'dive', startDive );
	screens.on( 'resume', play );
	screens.on( 'end', () => dive.end( 'quit' ) );
	screens.on( 'logbook', () => toast( 'Carnet : bientôt' ) );
	screens.status( `Prêt — ${engine.backendName}, qualité ${ { low: 'basse', medium: 'moyenne', high: 'haute' }[ W.qualityKey ]}` );
	screens.setReady( true );
	if ( params.autostart ) {

		const c = screens.choices();
		startDive( { ...c, mode: params.mode || 'relax', wetsuit: params.suit ?? true, time: params.time } );

	}

	if ( params.debug ) window.__game = { engine, scene, zones, residents, features, animals, audio: sound.audio, map, controller, hf, THREE, lighting, input, schools, dive, screens, W };
	window.__ready = true; // lu par tools/shots.mjs

}

main().catch( ( e ) => {

	console.error( e );
	screens.status( 'Erreur au démarrage : ' + e.message );

} );
