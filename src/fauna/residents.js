// Poissons sédentaires (demoiselles, barbiers, poissons-clowns, poissons-papillons) : chacun
// tourne autour de son abri (une colonie de flore de la zone). Tout est calculé dans le vertex
// shader à partir de l'abri et du temps : aucun coût processeur, quel que soit leur nombre.
// Réaction au plongeur : les poissons-clowns rentrent dans l'anémone, les autres s'écartent.

import * as THREE from 'three/webgpu';
import { attribute, uniform, positionLocal, normalLocal, instanceIndex, hash, sin, cos, smoothstep, step, mix, vec3, float, length, normalize } from 'three/tsl';
import { gameTime } from '../core/loop.js';
import { fishGeometry } from './fishGeometry.js';

/** Position du plongeur (mise à jour à chaque image). */
export const playerPosition = uniform( new THREE.Vector3() );

class ResidentMaterial extends THREE.MeshStandardNodeMaterial {

	constructor( spec ) {

		super( { roughness: 0.45, metalness: 0.1, vertexColors: true, side: THREE.DoubleSide } );
		this.spec = spec;
		this.name = 'Resident.' + spec.species;

	}

	setupPosition( builder ) {

		const s = this.spec;
		const home = attribute( 'home', 'vec4' );
		const r = home.w;
		const sign = step( 0.5, r ).mul( 2 ).sub( 1 );
		const t = gameTime.mul( s.speed ).mul( r.mul( 0.5 ).add( 0.75 ) ).add( r.mul( 40 ) );
		const orbit = float( s.radius ).mul( r.mul( 0.6 ).add( 0.4 ) );
		const bob = sin( t.mul( 0.73 ).add( r.mul( 9 ) ) ).mul( s.radius * 0.3 );
		let p = home.xyz.add( vec3( cos( t ).mul( orbit ), bob, sin( t ).mul( orbit ).mul( sign ) ) );

		// Réaction au plongeur.
		const away = p.sub( playerPosition );
		const k = smoothstep( s.fear, s.fear * 0.35, length( away ) );
		if ( s.hide ) p = mix( p, home.xyz.sub( vec3( 0, 0.12, 0 ) ), k );
		else p = p.add( normalize( away ).mul( k.mul( s.fear * 0.7 ) ) );

		// Cap : tangente à l'orbite. Rotation autour de y (sin a = hx, cos a = hz).
		const hx = sin( t ).negate(), hz = cos( t ).mul( sign );
		// Ondulation de nage dans le repère du poisson.
		const z = positionLocal.z;
		const amount = smoothstep( 0.3, - 0.55, z ).mul( 0.09 ).add( 0.008 );
		const wave = sin( gameTime.mul( hash( instanceIndex ).mul( 3 ).add( 10 ) ).add( z.mul( 7 ) ) ).mul( amount );
		const lx = positionLocal.x.add( wave );
		const size = float( s.length ).mul( r.mul( 0.4 ).add( 0.8 ) );
		const local = vec3( lx.mul( hz ).add( z.mul( hx ) ), positionLocal.y, lx.mul( hx ).negate().add( z.mul( hz ) ) ).mul( size );
		positionLocal.assign( local.add( p ) );
		const n = normalLocal;
		normalLocal.assign( vec3( n.x.mul( hz ).add( n.z.mul( hx ) ), n.y, n.x.mul( hx ).negate().add( n.z.mul( hz ) ) ) );
		return super.setupPosition( builder );

	}

}

/**
 * Crée le gestionnaire des résidents. specs : world.residents.
 * attach(zone) ajoute les poissons d'une zone construite ; detach(zone) libère ses tampons.
 */
export function createResidents( specs, { fishScale = 1 } = {} ) {

	const shared = specs.map( ( spec ) => {

		const geometry = fishGeometry( spec.colors, spec.shape );
		return { spec, geometry, material: new ResidentMaterial( spec ) };

	} );

	return {
		/** Un poisson de chaque espèce (pour compiler tous les shaders avant de jouer). */
		warmupMeshes() {

			return shared.map( ( { geometry, material } ) => {

				const g = new THREE.BufferGeometry();
				for ( const name in geometry.attributes ) g.setAttribute( name, geometry.attributes[ name ] );
				g.setAttribute( 'home', new THREE.InstancedBufferAttribute( new Float32Array( 4 ), 4 ) );
				const mesh = new THREE.InstancedMesh( g, material, 1 );
				mesh.frustumCulled = false;
				return mesh;

			} );

		},
		attach( zone ) {

			zone.residents = [];
			for ( const { spec, geometry, material } of shared ) {

				const src = zone.anchors[ spec.from ];
				if ( ! src ) continue;
				// Abris espacés (≥ spacing m), dans la plage de profondeur, au plus maxHomes par zone.
				const homes = [];
				for ( let i = 0; i < src.length && homes.length < spec.maxHomes * 4; i += 4 ) {

					const x = src[ i ], y = src[ i + 1 ], z = src[ i + 2 ];
					if ( spec.depth && ( - y < spec.depth[ 0 ] || - y > spec.depth[ 1 ] ) ) continue;
					let ok = true;
					for ( let h = 0; h < homes.length && ok; h += 4 ) ok = Math.hypot( homes[ h ] - x, homes[ h + 2 ] - z ) > spec.spacing;
					if ( ok ) homes.push( x, y + spec.lift * src[ i + 3 ], z, 0 );

				}

				const nh = homes.length / 4;
				const per = Math.max( 1, Math.round( spec.perHome * ( spec.fixed ? 1 : fishScale ) ) );
				const count = nh * per;
				if ( count === 0 ) continue;
				const attr = new Float32Array( count * 4 );
				for ( let f = 0; f < count; f ++ ) {

					const h = ( f % nh ) * 4;
					attr[ f * 4 ] = homes[ h ]; attr[ f * 4 + 1 ] = homes[ h + 1 ]; attr[ f * 4 + 2 ] = homes[ h + 2 ];
					attr[ f * 4 + 3 ] = ( ( Math.imul( f + zone.key * 977 + 1, 2654435761 ) >>> 0 ) % 10000 ) / 10000;

				}

				// Géométrie propre à la zone, mais tampons du corps partagés entre toutes les zones.
				const g = new THREE.BufferGeometry();
				for ( const name in geometry.attributes ) g.setAttribute( name, geometry.attributes[ name ] );
				g.setAttribute( 'home', new THREE.InstancedBufferAttribute( attr, 4 ) );
				const mesh = new THREE.InstancedMesh( g, material, count );
				mesh.name = 'resident.' + spec.species;
				mesh.frustumCulled = false; // positions calculées dans le shader ; la zone gère la distance
				zone.group.add( mesh );
				zone.residents.push( mesh );

			}

		},
		detach( zone ) {

			if ( ! zone.residents ) return;
			for ( const mesh of zone.residents ) {

				// Ne libérer que l'attribut propre à la zone (le corps est partagé).
				const g = mesh.geometry;
				for ( const name of Object.keys( g.attributes ) ) if ( name !== 'home' ) g.deleteAttribute( name );
				g.dispose();
				mesh.dispose();

			}

			zone.residents = null;

		},
		update( camPos ) {

			playerPosition.value.copy( camPos );

		}
	};

}

