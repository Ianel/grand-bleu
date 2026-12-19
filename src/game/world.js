// Construction de la scène d'un monde : eau, lumière, relief en zones, flore, faune, bateau,
// choix de la qualité et précompilation des shaders. Ne dépend d'aucune touche ni d'aucun écran.

import * as THREE from 'three/webgpu';
import { QUALITY, pickQuality } from '../core/quality.js';
import { applyWorldWater, setTimeOfDay, installWater } from '../ocean/waterMedium.js';
import { createCaustics } from '../ocean/caustics.js';
import { createLighting } from '../ocean/lighting.js';
import { createSurface } from '../ocean/surface.js';
import { createParticles } from '../ocean/particles.js';
import { createLightShafts } from '../ocean/lightShafts.js';
import { applyWorldSurge } from '../ocean/currents.js';
import { createHeightfield } from '../world/heightfield.js';
import { createZones } from '../world/zones.js';
import { createFeatures } from '../world/features.js';
import { createLightSpots } from '../world/lightSpots.js';
import { floraWarmupMeshes } from '../world/flora.js';
import { loadAssets } from '../world/assets.js';
import { createBoat } from '../world/boat.js';
import { createCoralDamage } from '../world/coralDamage.js';
import { createResidents } from '../fauna/residents.js';
import { createAnimals } from '../fauna/animals.js';
import { createSchools } from '../fauna/schools.js';
import { createBubbles } from '../player/bubbles.js';
import { createMap } from '../ui/map.js';

/**
 * @param {{ engine, world, worldUrl, params, status:(text:string, progress?:number)=>void, p0:number[], look:number[] }} o
 * p0 / look : position et regard de départ (mesure de qualité, préchargement des zones).
 */
export async function buildWorld( { engine, world, worldUrl, params, status, p0, look } ) {

	const { scene, camera, playerRig } = engine;

	// --- Eau et lumière ---
	applyWorldWater( world.water );
	applyWorldSurge( world.water.surge );
	installWater( scene );
	let caustics = createCaustics();
	const lighting = createLighting( { scene, camera, caustics } );
	const surface = createSurface( { amplitude: world.water.waveHeight } );
	scene.add( surface.mesh );

	// --- Relief et flore : zones de 64 m générées en worker ---
	const hf = createHeightfield( world.terrain, world.seed );
	const residents = createResidents( world.residents || [] );
	let damage = null;
	status( 'Dessin de la carte…', 0.12 );
	const map = createMap( world, hf );
	// Modèles externes du manifeste (s'il y en a) avant la construction des premières zones.
	const replaced = await loadAssets();
	if ( replaced.length ) console.info( 'Modèles chargés :', replaced.join( ', ' ) );
	const zones = createZones( {
		scene, world, visibility: world.water.visibility,
		density: QUALITY[ params.quality || 'medium' ].coralDensity,
		workerUrl: new URL( '../world/zone.worker.js', import.meta.url ),
		onBuilt: ( z ) => { residents.attach( z ); if ( damage ) damage.reapply( z ); },
		onDispose: ( z ) => residents.detach( z )
	} );
	damage = createCoralDamage( zones );
	const features = createFeatures( world.features || [], hf, world.seed );
	scene.add( features.group );
	zones.extraColliders = features.colliders;
	status( 'Génération du récif…', 0.18 );
	await zones.preload( p0[ 0 ], p0[ 2 ], world.water.visibility * 1.6, ( f ) => status( 'Génération du récif…', 0.18 + f * 0.55 ) );

	// --- Qualité : courte mesure, ou ?quality= ---
	let qualityKey = params.quality;
	if ( ! qualityKey ) {

		status( 'Mesure des performances…', 0.75 );
		qualityKey = pickQuality( await measure( engine, { x: p0[ 0 ], y: p0[ 1 ], z: p0[ 2 ], yaw: look[ 0 ] } ) );
		// Casque autonome (Quest) : la mesure se fait en 2D, la VR rend deux yeux ; pas de « Haute ».
		if ( qualityKey === 'high' && /OculusBrowser|Quest/.test( navigator.userAgent ) ) qualityKey = 'medium';

	}

	const Q = QUALITY[ qualityKey ];
	engine.basePixelRatio = Math.min( devicePixelRatio, Q.maxPixelRatio );
	engine.setRenderScale( 1 );
	if ( Q.chromatic ) {

		caustics = createCaustics( { chromatic: true } );
		lighting.setCaustics( caustics );

	}

	if ( Q.coralDensity !== QUALITY[ params.quality || 'medium' ].coralDensity ) zones.setDensity( Q.coralDensity );
	residents.fishScale = Q.fish;

	// --- Contenu dépendant de la qualité ---
	// Eau riche en plancton (world.water.plankton) : plus de particules en suspension.
	const particles = createParticles( { count: Math.round( Q.particles * ( world.water.plankton ?? 1 ) ), lighting } );
	scene.add( particles.mesh );
	const shafts = createLightShafts( { count: Q.shafts } );
	scene.add( shafts.mesh );
	const bubbles = createBubbles( { lighting } );
	scene.add( bubbles.mesh );
	const boat = createBoat( world, world.water.waveHeight );
	scene.add( boat.group, boat.coast );
	const yaw = THREE.MathUtils.degToRad( look[ 0 ] );
	const schools = createSchools( world, hf, { fishScale: Q.fish, freeze: params.freeze, worldModuleUrl: worldUrl,
		player: { x: p0[ 0 ], y: p0[ 1 ], z: p0[ 2 ], fx: - Math.sin( yaw ), fz: - Math.cos( yaw ), speed: 0, lamp: 0 } } );
	scene.add( schools.group );
	const lightSpots = createLightSpots( world.lightSpots || [], hf, new Map( world.pois.map( ( p ) => [ p.id, p ] ) ) );
	scene.add( lightSpots.group );
	const animals = createAnimals( world, hf, { freeze: params.freeze, solids: features.solids, lights: lightSpots.lights, night: params.time === 'night' } );
	scene.add( animals.group );
	/** Heure de la plongée : eau, lumières du monde et comportements de nuit. */
	const setTime = ( time ) => {

		setTimeOfDay( world.light, time );
		lighting.setLamp( time === 'night' );
		lightSpots.setNight( time === 'night' );
		animals.setNight( time === 'night' );

	};
	setTime( params.time );

	return {
		world, hf, zones, features, residents, damage, map, lighting, surface, particles, shafts, bubbles, boat,
		schools, animals, lightSpots, qualityKey, setTime,
		get caustics() {

			return caustics;

		},
		/** Précompile les shaders de la scène, plus flore et poissons sédentaires absents à ce stade. */
		async warmup() {

			status( 'Préparation des shaders…', 0.88 );
			const warm = new THREE.Group();
			warm.add( ...floraWarmupMeshes( world.seed ), ...residents.warmupMeshes() );
			warm.position.copy( playerRig.position );
			scene.add( warm );
			await engine.renderer.compileAsync( scene, camera );
			warm.removeFromParent();
			for ( const m of warm.children ) {

				// Poissons sédentaires : attributs partagés à détacher avant de libérer leur géométrie.
				if ( m.geometry.attributes.home ) { for ( const k of Object.keys( m.geometry.attributes ) ) if ( k !== 'home' ) m.geometry.deleteAttribute( k ); m.geometry.dispose(); }
				m.dispose();

			}

		}
	};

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
