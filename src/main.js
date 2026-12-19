// Démarrage du jeu : assemble le moteur, l'eau, le monde, le plongeur, la faune et le son.

import * as THREE from 'three/webgpu';
import { readParams } from './core/params.js';
import { Engine } from './core/engine.js';
import { Loop } from './core/loop.js';
import { Input } from './core/input.js';
import { QUALITY, pickQuality, DynamicScale } from './core/quality.js';
import { createDebugPanel } from './core/debug.js';
import { applyWorldWater, setTimeOfDay, installWater } from './ocean/waterMedium.js';
import { createCaustics } from './ocean/caustics.js';
import { createLighting } from './ocean/lighting.js';
import { createSurface } from './ocean/surface.js';
import { createParticles } from './ocean/particles.js';
import { createLightShafts } from './ocean/lightShafts.js';
import { applyWorldSurge } from './ocean/currents.js';
import { createHeightfield } from './world/heightfield.js';
import { createZones } from './world/zones.js';
import { createFeatures } from './world/features.js';
import { createResidents } from './fauna/residents.js';
import { createAnimals } from './fauna/animals.js';
import { floraWarmupMeshes } from './world/flora.js';
import { loadAssets } from './world/assets.js';
import { createBoat } from './world/boat.js';
import { createSchools } from './fauna/schools.js';
import { createController } from './player/controller.js';
import { createBreathing, updateBreathing } from './player/breathing.js';
import { createBubbles } from './player/bubbles.js';
import { AudioEngine } from './audio/audioEngine.js';
import { createBreathingSound } from './audio/breathing.js';
import { createAmbience } from './audio/ambience.js';
import { createSpatialSound } from './audio/spatial.js';
import { createVRButton } from './xr/session.js';
import { createXRControllers } from './xr/controllers.js';
import { createMenus } from './ui/menus.js';
import { createToast } from './ui/toast.js';
import { createMap } from './ui/map.js';

const WORLDS = [ 'great-barrier-reef' ];
const params = readParams();
const menus = createMenus();

addEventListener( 'error', ( e ) => menus.status( 'Erreur : ' + e.message ) );
addEventListener( 'unhandledrejection', ( e ) => menus.status( 'Erreur : ' + ( e.reason && e.reason.message || e.reason ) ) );

async function main() {

	const worldId = WORLDS.includes( params.world ) ? params.world : WORLDS[ 0 ];
	if ( worldId !== params.world ) console.warn( `Monde inconnu « ${params.world} », chargement de ${worldId}.` );
	const worldUrl = new URL( `./worlds/${worldId}.js`, import.meta.url ).href;
	const world = ( await import( worldUrl ) ).default;

	menus.status( 'Initialisation du rendu…' );
	const engine = await new Engine( { container: document.body, forceWebGL: params.backend === 'webgl' } ).init();
	const { scene, camera, playerRig } = engine;
	console.info( `Grand Bleu : backend ${engine.backendName}` );

	// --- Eau et lumière ---
	applyWorldWater( world.water );
	applyWorldSurge( world.water.surge );
	setTimeOfDay( world.light, params.time );
	installWater( scene );
	let caustics = createCaustics();
	const lighting = createLighting( { scene, camera, caustics } );
	const surface = createSurface( { amplitude: world.water.waveHeight } );
	scene.add( surface.mesh );

	// --- Relief et flore : zones de 64 m générées en worker ---
	const hf = createHeightfield( world.terrain, world.seed );
	const sp = world.spawn;
	const p0 = params.pos || [ sp.x, sp.y, sp.z ];
	const look = params.look || [ sp.yaw, sp.pitch ];
	const residents = createResidents( world.residents || [] );
	// Modèles externes du manifeste (s'il y en a) avant la construction des premières zones.
	menus.status( 'Dessin de la carte…' );
	const map = createMap( world, hf );
	const replaced = await loadAssets();
	if ( replaced.length ) console.info( 'Modèles chargés :', replaced.join( ', ' ) );
	const zones = createZones( {
		scene, world, visibility: world.water.visibility,
		density: QUALITY[ params.quality || 'medium' ].coralDensity,
		workerUrl: new URL( './world/zone.worker.js', import.meta.url ),
		onBuilt: ( z ) => residents.attach( z ),
		onDispose: ( z ) => residents.detach( z )
	} );
	const features = createFeatures( world.features || [], hf, world.seed );
	scene.add( features.group );
	zones.extraColliders = features.colliders;
	menus.status( 'Génération du récif…' );
	await zones.preload( p0[ 0 ], p0[ 2 ], world.water.visibility * 1.6 );

	// --- Joueur ---
	const loop = new Loop( engine, { freeze: params.freeze } );
	const input = new Input( document.body );
	const xr = { isPresenting: () => engine.renderer.xr.isPresenting };
	const camPos = new THREE.Vector3();

	// --- Choix de la qualité : courte mesure, ou ?quality= ---
	let qualityKey = params.quality;
	if ( ! qualityKey ) {

		menus.status( 'Mesure des performances…' );
		qualityKey = pickQuality( await measure( engine, { x: p0[ 0 ], y: p0[ 1 ], z: p0[ 2 ], yaw: look[ 0 ] } ) );

	}

	const Q = QUALITY[ qualityKey ];
	engine.basePixelRatio = Math.min( devicePixelRatio, Q.maxPixelRatio );
	engine.setRenderScale( 1 );
	if ( Q.chromatic ) {

		caustics = createCaustics( { chromatic: true } );
		lighting.setCaustics( caustics );

	}

	// --- Contenu dépendant de la qualité ---
	if ( Q.coralDensity !== QUALITY[ params.quality || 'medium' ].coralDensity ) zones.setDensity( Q.coralDensity );
	residents.fishScale = Q.fish;
	const controller = createController( { rig: playerRig, camera, hf, colliders: zones, bounds: world.bounds, assist: params.assist, xr } );
	controller.setPose( p0[ 0 ], Math.max( Math.min( p0[ 1 ], 0.1 ), hf.height( p0[ 0 ], p0[ 2 ] ) + 0.8 ), p0[ 2 ], look[ 0 ], look[ 1 ] );

	const particles = createParticles( { count: Q.particles, lighting } );
	scene.add( particles.mesh );
	const shafts = createLightShafts( { count: Q.shafts } );
	scene.add( shafts.mesh );
	const bubbles = createBubbles( { lighting } );
	scene.add( bubbles.mesh );
	const boat = createBoat( world, world.water.waveHeight );
	scene.add( boat.group, boat.coast );
	const schools = createSchools( world, hf, { fishScale: Q.fish, freeze: params.freeze, worldModuleUrl: worldUrl,
		player: { x: playerRig.position.x, y: playerRig.position.y, z: playerRig.position.z,
			fx: - Math.sin( playerRig.rotation.y ), fz: - Math.cos( playerRig.rotation.y ), speed: 0, lamp: 0 } } );
	scene.add( schools.group );
	const animals = createAnimals( world, hf, { freeze: params.freeze } );
	scene.add( animals.group );
	lighting.setLamp( params.lamp || params.time === 'night' );

	// Compilation de tous les shaders (flore, poissons sédentaires) avant de jouer : sinon la
	// première zone qui contient une nouvelle espèce provoquerait une saccade.
	menus.status( 'Préparation des shaders…' );
	const warm = new THREE.Group();
	warm.add( ...floraWarmupMeshes( world.seed ), ...residents.warmupMeshes() );
	warm.position.copy( playerRig.position );
	scene.add( warm );
	await engine.renderer.compileAsync( scene, camera );
	warm.removeFromParent();
	for ( const m of warm.children ) {

		if ( m.geometry.attributes.home ) { for ( const k of Object.keys( m.geometry.attributes ) ) if ( k !== 'home' ) m.geometry.deleteAttribute( k ); m.geometry.dispose(); }
		m.dispose();

	}

	// --- Respiration, bulles, son ---
	const breathing = createBreathing();
	const audio = new AudioEngine();
	let breathSound = null, ambience = null, spatial = null;
	const earFwd = new THREE.Vector3(), earUp = new THREE.Vector3(), earQuat = new THREE.Quaternion();
	breathing.onPhase = ( phase, duration ) => {

		if ( phase === 'exhale' && playerRig.position.y < - 0.3 ) bubbles.exhale( 14 + Math.round( breathing.effort * 14 ), duration );
		if ( breathSound ) breathSound.onPhase( phase, duration );

	};

	// --- VR ---
	const xrControllers = createXRControllers( engine, input.intents );
	menus.addVRButton( createVRButton( engine, {
		forceWebGL: params.xr === 'webgl',
		onStart: () => {

			input.xrActive = true;
			controller.state.comfortScale = 0.3; // houle réduite en VR
			camera.rotation.set( 0, 0, 0 );
			menus.hide();
			startAudio();

		},
		onEnd: () => {

			input.xrActive = false;
			controller.state.comfortScale = 1;
			menus.show( 'Reprendre' );

		}
	} ) );

	// --- Boucle ---
	const dyn = new DynamicScale( engine, { enabled: ! params.freeze } );
	const debug = params.debug ? createDebugPanel( engine, () => ( {
		quality: qualityKey, scale: engine.renderScale.toFixed( 2 ),
		pos: `${playerRig.position.x.toFixed( 1 )}, ${playerRig.position.y.toFixed( 1 )}, ${playerRig.position.z.toFixed( 1 )}`,
		depth: controller.state.depth.toFixed( 1 ), speed: controller.state.speed.toFixed( 2 ),
		buoyancy: controller.state.buoyancy.toFixed( 1 ), bcd: ( controller.state.diver.bcdGas * 1000 ).toFixed( 1 ),
		zones: `${zones.stats.built} prêtes, ${zones.stats.queued + zones.stats.inFlight} en cours   worker ${zones.stats.workerMs.toFixed( 0 )} ms   construction ${zones.stats.buildMs.toFixed( 1 )} ms`,
		heap: performance.memory ? Math.round( performance.memory.usedJSHeapSize / 1048576 ) : 0
	} ) ) : null;

	const toast = createToast();
	let lastBcd = 0;
	const LATER = { interact: 'Interagir', photo: 'Appareil photo', scooter: 'Scooter', computer: 'Ordinateur de plongée', logbook: 'Carnet' };
	// Retour visuel des commandes (et annonce de celles prévues en phase 3).
	function feedback( intents ) {

		if ( intents.bcd !== lastBcd && intents.bcd !== 0 ) toast( intents.bcd > 0 ? 'Gilet : gonflage' : 'Gilet : purge' );
		lastBcd = intents.bcd;
		for ( const k in LATER ) if ( intents.pressed[ k ] ) toast( `${LATER[ k ]} : prévu en phase 3` );

	}

	// Lieux nommés : annoncés discrètement à la première visite.
	let coralWarn = 0; // rappel « ne pas toucher le corail » au plus toutes les 90 s
	const visited = new Set();
	let hintShown = false;
	let poiTimer = 0;
	function announce( dt ) {

		poiTimer += dt;
		if ( poiTimer < 0.5 || ! input.enabled ) return;
		poiTimer = 0;
		const pois = world.pois || [];
		for ( let i = 0; i < pois.length; i ++ ) {

			const p = pois[ i ];
			if ( visited.has( p.id ) ) continue;
			if ( Math.hypot( p.x - camPos.x, p.z - camPos.z ) < 18 ) { visited.add( p.id ); toast( p.name, 3000 ); }

		}

	}

	const playerInfo = { x: 0, y: 0, z: 0, fx: 0, fz: - 1, speed: 0, lamp: 0, noise: 0 };
	const camDir = new THREE.Vector3();
	let audioTimer = 0;
	loop.add( { update( dt, t ) {

		const intents = input.poll();
		if ( input.xrActive ) xrControllers.update();
		if ( intents.pressed.lamp ) {

			lighting.toggleLamp();
			toast( lighting.state.lampOn ? 'Lampe allumée' : 'Lampe éteinte' );

		}

		feedback( intents );
		if ( intents.pressed.map && ! input.xrActive ) map.toggle( playerInfo, visited );

		// Accueil et pause : le plongeur est figé (le monde continue de vivre derrière le menu).
		const pdt = input.enabled || input.xrActive ? dt : 0;
		breathing.effort = controller.state.effort;
		if ( pdt > 0 ) updateBreathing( breathing, pdt );
		controller.update( pdt, t, intents, breathing.lung );
		input.consume();

		camera.getWorldPosition( camPos );
		surface.update( camPos );
		lighting.update();
		zones.update( camPos, dt );
		features.update( camPos, world.water.visibility * 1.6 );
		announce( dt );
		if ( ! input.enabled && map.open ) map.hide();
		map.update( dt, playerInfo, visited );
		if ( controller.state.coralContact && coralWarn <= 0 ) { coralWarn = 90; toast( 'Attention au corail : il est vivant et fragile. Gardez vos distances.', 4000 ); }
		coralWarn -= dt;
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

		audioTimer += dt;
		if ( ambience && audioTimer > 0.1 ) {

			audioTimer = 0;
			audio.setUnderwater( camPos.y < 0 );
			ambience.update( Math.max( 0, - camPos.y ) );

		}

		if ( spatial ) {

			camera.getWorldDirection( earFwd );
			earUp.set( 0, 1, 0 ).applyQuaternion( camera.getWorldQuaternion( earQuat ) );
			spatial.update( dt, camPos, earFwd, earUp, camPos.y < 0 );

		}

	} } );
	loop.onFrame = ( dt, ms ) => {

		dyn.update( dt, loop.frameMs );
		if ( debug ) debug.frame( ms );

	};
	await loop.start();

	async function startAudio() {

		if ( ambience ) return audio.start();
		try {

			await audio.start();
			breathSound = createBreathingSound( audio );
			ambience = createAmbience( audio );
			spatial = createSpatialSound( audio, {
				sounds: world.sounds, seed: world.seed, height: hf.height, sandiness: hf.sandiness,
				followers: Object.fromEntries( ( world.sounds || [] ).filter( ( s ) => s.follow )
					.map( ( s ) => [ s.follow, ( out ) => schools.positionOf( s.follow, out ) ] ) )
			} );

		} catch ( e ) {

			console.warn( 'Son indisponible :', e );

		}

	}

	function play() {

		menus.hide();
		input.enabled = true;
		input.lock();
		startAudio();
		if ( ! hintShown ) { hintShown = true; setTimeout( () => toast( 'M : carte du récif', 3000 ), 2500 ); }

	}

	input.onPause = () => {

		input.enabled = false;
		menus.show( 'Reprendre' );

	};
	menus.onStart( play );
	menus.status( `Prêt — ${engine.backendName}, qualité ${ { low: 'basse', medium: 'moyenne', high: 'haute' }[ qualityKey ]}` );
	menus.ready();
	if ( params.autostart ) { menus.hide(); input.enabled = true; }
	if ( params.debug ) window.__game = { engine, scene, zones, residents, features, animals, audio, map, controller, hf, THREE, lighting, input, schools };
	window.__ready = true; // lu par tools/shots.mjs

}

/** Mesure courte (≈ 1,5 s) de la durée d'image, vue depuis le point de départ. */
function measure( engine, sp ) {

	return new Promise( ( resolve ) => {

		const { renderer, scene, camera, playerRig } = engine;
		playerRig.position.set( sp.x, sp.y, sp.z );
		playerRig.rotation.set( 0, THREE.MathUtils.degToRad( sp.yaw ), 0 );
		const times = [];
		let last = 0;
		renderer.setAnimationLoop( () => {

			const now = performance.now();
			if ( last ) times.push( now - last );
			last = now;
			renderer.render( scene, camera );
			if ( times.length >= 60 ) {

				renderer.setAnimationLoop( null );
				const kept = times.slice( 20 ).sort( ( a, b ) => a - b );
				const median = kept[ Math.floor( kept.length / 2 ) ];
				console.info( `Mesure de qualité : médiane ${median.toFixed( 1 )} ms` );
				resolve( median );

			}

		} );

	} );

}

main().catch( ( e ) => {

	console.error( e );
	menus.status( 'Erreur au démarrage : ' + e.message );

} );
