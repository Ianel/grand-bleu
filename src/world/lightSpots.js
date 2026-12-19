// Lumières posées au fond pour la plongée de nuit (config du monde : lightSpots) :
// projecteurs tournés vers le haut, faisceaux, colonne de plancton attiré par la lumière.
// Les animaux « feeder » (mantas) viennent y faire des boucles la nuit (animalBrain.js).
// Une PointLight par lieu, toujours présente (éteinte le jour par son intensité : changer le
// nombre de lumières recompilerait tous les shaders). Absorption lumière → objet dans son colorNode.

import * as THREE from 'three/webgpu';
import {
	Fn, attribute, uniform, vec3, float, sin, cos, exp, max, length, smoothstep, pow, mod,
	distance, positionWorld, cameraPosition, normalize, cross
} from 'three/tsl';
import { gameTime } from '../core/loop.js';
import { water } from '../ocean/waterMedium.js';
import { createRng } from '../core/rng.js';

const PLANKTON = 900;

/** spots : [{ poi, lamps, color, power }] ; pois : Map id → { x, z }. */
export function createLightSpots( spots, hf, pois ) {

	const group = new THREE.Group();
	group.name = 'lightSpots';
	// Projecteurs, faisceaux et plancton : seulement la nuit (masqués le jour, rien à dessiner).
	const gear = new THREE.Group();
	gear.visible = false;
	group.add( gear );
	const night = uniform( 0 );
	const lights = [];
	const rng = createRng( 77 );

	// Verre des projecteurs : très lumineux la nuit, absorbé par l'eau comme le reste (fog).
	const lens = new THREE.MeshBasicNodeMaterial();
	lens.colorNode = vec3( 1, 0.97, 0.9 ).mul( night.mul( 6 ).add( 0.15 ) );
	const housing = new THREE.MeshStandardNodeMaterial( { color: 0x1a1c20, roughness: 0.6 } );

	// Faisceaux : cônes additifs, plus faibles en haut ; l'eau entre l'œil et le faisceau atténue.
	const beam = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } );
	beam.fog = false;
	const beamUp = attribute( 'beamUp', 'float' );
	beam.colorNode = vec3( 0.75, 0.88, 1 );
	beam.opacityNode = Fn( () => {

		const fade = exp( water.extinction.y.negate().mul( distance( positionWorld, cameraPosition ) ) );
		return night.mul( pow( beamUp.oneMinus(), 1.6 ) ).mul( fade ).mul( 0.07 );

	} )();

	for ( const [ s, spot ] of spots.entries() ) {

		const poi = pois.get( spot.poi );
		const x0 = poi.x, z0 = poi.z, y0 = hf.height( x0, z0 );
		const lamps = new THREE.Group();
		lamps.name = 'lightSpot.' + spot.poi;
		const n = spot.lamps ?? 5;
		for ( let i = 0; i < n; i ++ ) {

			// Projecteurs en couronne, chacun posé au fond et incliné vers le centre de la colonne.
			const a = i / n * Math.PI * 2 + rng() * 0.4, r = 1.2 + rng() * 0.8;
			const x = x0 + Math.cos( a ) * r, z = z0 + Math.sin( a ) * r;
			const y = hf.height( x, z );
			const lamp = new THREE.Group();
			const body = new THREE.Mesh( new THREE.CylinderGeometry( 0.07, 0.09, 0.28, 10 ), housing );
			const glass = new THREE.Mesh( new THREE.CircleGeometry( 0.065, 12 ), lens );
			glass.rotation.x = - Math.PI / 2;
			glass.position.y = 0.141;
			lamp.add( body, glass );
			lamp.position.set( x, y + 0.12, z );
			lamp.rotation.set( Math.sin( a ) * 0.25, 0, - Math.cos( a ) * 0.25 );
			lamps.add( lamp );
			const cone = new THREE.CylinderGeometry( 1.2, 0.07, 7, 16, 6, true );
			cone.translate( 0, 3.5 + 0.14, 0 );
			const p = cone.attributes.position, up = new Float32Array( p.count );
			for ( let k = 0; k < p.count; k ++ ) up[ k ] = ( p.getY( k ) - 0.14 ) / 7;
			cone.setAttribute( 'beamUp', new THREE.BufferAttribute( up, 1 ) );
			const m = new THREE.Mesh( cone, beam );
			m.position.copy( lamp.position ); m.rotation.copy( lamp.rotation );
			m.renderOrder = 21;
			lamps.add( m );

		}

		gear.add( lamps, plankton( x0, y0, z0, night, s ) );
		// La lumière : un peu au-dessus des projecteurs, éclaire vers le haut ce qui passe (mantas).
		const L = { x: x0, y: y0, z: z0 };
		lights.push( L );
		const power = uniform( 0 ), pos = uniform( new THREE.Vector3( x0, y0 + 0.8, z0 ) );
		const light = new THREE.PointLight( 0xffffff, 1, 18, 1.2 );
		light.position.copy( pos.value );
		const color = new THREE.Color().fromArray( spot.color || [ 0.8, 0.9, 1 ] );
		light.colorNode = vec3( color.r, color.g, color.b ).mul( power ).mul( exp( water.extinction.negate().mul( distance( pos, positionWorld ) ) ) );
		light.userData.power = power;
		light.userData.full = spot.power ?? 450;
		group.add( light );

	}

	return {
		group,
		lights,
		setNight( on ) {

			night.value = on ? 1 : 0;
			gear.visible = on;
			group.traverse( ( o ) => { if ( o.isPointLight ) o.userData.power.value = on ? o.userData.full : 0; } );

		}
	};

}

/** Plancton attiré par la lumière : colonne de points qui tourbillonnent, allumés la nuit. */
function plankton( x0, y0, z0, night, seed ) {

	const rng = createRng( 300 + seed );
	const corner = new Float32Array( PLANKTON * 8 ), seeds = new Float32Array( PLANKTON * 16 );
	const index = new Uint32Array( PLANKTON * 6 );
	const C = [ - 1, - 1, 1, - 1, 1, 1, - 1, 1 ];
	for ( let i = 0; i < PLANKTON; i ++ ) {

		const s = [ rng(), rng(), rng(), rng() ];
		for ( let v = 0; v < 4; v ++ ) { corner.set( [ C[ v * 2 ], C[ v * 2 + 1 ] ], ( i * 4 + v ) * 2 ); seeds.set( s, ( i * 4 + v ) * 4 ); }
		index.set( [ i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3 ], i * 6 );

	}

	const g = new THREE.BufferGeometry();
	g.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( PLANKTON * 12 ), 3 ) );
	g.setAttribute( 'corner', new THREE.BufferAttribute( corner, 2 ) );
	g.setAttribute( 'seed', new THREE.BufferAttribute( seeds, 4 ) );
	g.setIndex( new THREE.BufferAttribute( index, 1 ) );
	g.boundingSphere = new THREE.Sphere( new THREE.Vector3( x0, y0 + 4, z0 ), 8 );

	const cr = attribute( 'corner', 'vec2' ), sd = attribute( 'seed', 'vec4' );
	const base = vec3( x0, y0, z0 );
	const m = new THREE.MeshBasicNodeMaterial( { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } );
	m.fog = false;
	m.positionNode = Fn( () => {

		// Tourbillon : chaque grain tourne autour de l'axe, monte lentement et recommence en bas.
		const h = mod( sd.y.mul( 7 ).add( gameTime.mul( sd.w.mul( 0.15 ).add( 0.05 ) ) ), 7 );
		const r = sd.x.sqrt().mul( 2.6 ).mul( h.div( 7 ).mul( 0.6 ).add( 0.5 ) );
		const a = sd.z.mul( 6.283 ).add( gameTime.mul( sd.w.sub( 0.5 ).mul( 0.6 ) ) );
		const center = base.add( vec3( cos( a ).mul( r ), h.add( 0.3 ), sin( a ).mul( r ) ) );
		const dir = normalize( center.sub( cameraPosition ) );
		const right = normalize( cross( dir, vec3( 0, 1, 0 ) ) );
		const up = cross( right, dir );
		return center.add( right.mul( cr.x ).add( up.mul( cr.y ) ).mul( sd.w.mul( 0.025 ).add( 0.012 ) ) );

	} )();
	// Grains éclairés par les projecteurs (plus près = plus brillants), atténués par l'eau vers l'œil.
	m.colorNode = Fn( () => {

		const dl = distance( positionWorld, base ).max( 0.6 );
		const lit = float( 12 ).div( dl.mul( dl ).add( 1 ) );
		return vec3( 0.85, 0.92, 1 ).mul( lit ).mul( exp( water.extinction.negate().mul( distance( positionWorld, cameraPosition ) ) ) );

	} )();
	m.opacityNode = night.mul( pow( max( float( 1 ).sub( length( cr ) ), 0 ), 1.5 ) ).mul( smoothstep( 0.2, 0.6, distance( positionWorld, cameraPosition ) ) );
	const mesh = new THREE.Mesh( g, m );
	mesh.name = 'plankton';
	mesh.renderOrder = 22;
	return mesh;

}
