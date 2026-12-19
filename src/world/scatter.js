// Placement des coraux en instances : par espèces dominantes (bruit de zone), en colonies
// (processus de Thomas : des « parents » puis des enfants groupés), selon profondeur et pente.
// Rendu par cellules de terrain pour le culling par distance (la brume cache tout au-delà).

import * as THREE from 'three/webgpu';
import { Fn, positionLocal, positionGeometry, smoothstep, clamp } from 'three/tsl';
import { createRng } from '../core/rng.js';
import { createSimplex2, fbm2 } from './noise.js';
import { BUILDERS as CORAL_BUILDERS } from './coralGeometry.js';
import { FLORA_BUILDERS } from './floraGeometry.js';
import { swayOffset } from '../ocean/currents.js';

const PALETTES = {
	acropora: [ [ 0.45, 0.35, 0.22 ], [ 0.32, 0.2, 0.36 ], [ 0.16, 0.3, 0.42 ], [ 0.42, 0.4, 0.17 ] ],
	table: [ [ 0.36, 0.3, 0.17 ], [ 0.24, 0.3, 0.2 ], [ 0.42, 0.34, 0.25 ] ],
	porites: [ [ 0.5, 0.4, 0.18 ], [ 0.36, 0.24, 0.36 ], [ 0.3, 0.36, 0.2 ], [ 0.46, 0.32, 0.24 ] ],
	gorgonian: [ [ 0.62, 0.1, 0.06 ], [ 0.7, 0.3, 0.05 ], [ 0.46, 0.14, 0.42 ], [ 0.66, 0.55, 0.15 ] ],
	sponge: [ [ 0.42, 0.12, 0.26 ], [ 0.56, 0.25, 0.08 ], [ 0.3, 0.22, 0.15 ] ],
	rock: [ [ 0.22, 0.2, 0.16 ], [ 0.2, 0.21, 0.15 ], [ 0.26, 0.2, 0.2 ] ],
	leather: [ [ 0.62, 0.55, 0.3 ], [ 0.5, 0.52, 0.32 ], [ 0.66, 0.6, 0.45 ] ],
	softTree: [ [ 0.85, 0.2, 0.45 ], [ 0.6, 0.18, 0.7 ], [ 0.9, 0.35, 0.15 ], [ 0.95, 0.85, 0.75 ] ],
	anemone: [ [ 0.85, 0.75, 0.45 ], [ 0.55, 0.75, 0.45 ], [ 0.85, 0.5, 0.6 ] ],
	clam: [ [ 0.15, 0.4, 0.85 ], [ 0.2, 0.65, 0.55 ], [ 0.45, 0.25, 0.7 ], [ 0.55, 0.6, 0.2 ] ],
	seagrass: [ [ 0.28, 0.42, 0.14 ], [ 0.36, 0.44, 0.16 ], [ 0.42, 0.4, 0.18 ] ]
};

const BUILDERS = { ...CORAL_BUILDERS, ...FLORA_BUILDERS };

// Souplesse (amplitude de la houle) et collision par type.
const TYPE = {
	branching: { sway: 0.08, scale: [ 0.5, 1.3 ], collide: [ 0.4, 0.6 ], up: 0.3 },
	table: { sway: 0, scale: [ 0.7, 1.6 ], collide: [ 0.4, 0.9 ], up: 0.15 },
	massive: { sway: 0, scale: [ 0.5, 2.2 ], collide: [ 0.22, 0.5 ], up: 0.5 },
	fan: { sway: 1, scale: [ 0.6, 1.5 ], collide: null, up: 0.4 },
	sponge: { sway: 0, scale: [ 0.5, 1.3 ], collide: [ 0.5, 0.45 ], up: 0.3 },
	rock: { sway: 0, scale: [ 0.5, 2.4 ], collide: [ 0.2, 0.55 ], up: 1 },
	leather: { sway: 0.5, scale: [ 0.6, 1.5 ], collide: [ 0.3, 0.4 ], up: 0.5, double: true },
	softTree: { sway: 0.8, scale: [ 0.4, 1.1 ], collide: null, up: 0.3 },
	anemone: { sway: 4, scale: [ 0.7, 1.5 ], collide: null, up: 0.7 },
	clam: { sway: 0, scale: [ 0.5, 1.4 ], collide: [ 0.15, 0.3 ], up: 0.8, double: true },
	seagrass: { sway: 1.6, scale: [ 0.6, 1.3 ], collide: null, up: 1, double: true }
};

const VARIANTS = 2;

function makeMaterial( type ) {

	const m = new THREE.MeshStandardNodeMaterial( { roughness: 0.88, metalness: 0, vertexColors: true } );
	m.name = 'Coral.' + type;
	if ( type === 'fan' || TYPE[ type ].double ) m.side = THREE.DoubleSide;
	const sway = TYPE[ type ].sway;
	if ( sway > 0 ) {

		// Après instanciation, positionLocal est en coordonnées du monde (maillage à l'origine).
		m.positionNode = Fn( () => {

			const flex = clamp( positionGeometry.y, 0, 1.2 ).pow( 2 ).mul( sway );
			return positionLocal.add( swayOffset( positionLocal, flex ) );

		} )();

	}

	return m;

}

/**
 * Place les coraux. Renvoie { group, colliders, update(cameraPos) }.
 * colliders : Float32Array [x, y, z, r, …] et une grille d'accès rapide.
 */
export function scatterCorals( hf, cfg, seed, { density = 1, visibility = 22, bounds = 110 } = {} ) {

	const group = new THREE.Group();
	group.name = 'corals';
	const cellSize = cfg.cellSize;
	const cellsPerSide = Math.ceil( ( bounds * 2 ) / cellSize );
	const cells = new Map(); // clé → { center, meshes[] }
	const colliders = [];
	const anchors = {}; // type → [x, y, z, échelle, …] (habitats de la faune fixée)
	const nrm = [ 0, 0, 0 ];
	const m4 = new THREE.Matrix4();
	const q = new THREE.Quaternion();
	const q2 = new THREE.Quaternion();
	const up = new THREE.Vector3();
	const s3 = new THREE.Vector3();
	const p3 = new THREE.Vector3();
	const col = new THREE.Color();
	const Y = new THREE.Vector3( 0, 1, 0 );
	let total = 0;

	cfg.types.forEach( ( spec, ti ) => {

		const rng = createRng( seed * 31 + ti * 977 );
		const zone = createSimplex2( seed + 100 + ti );
		const T = TYPE[ spec.type ];
		const palette = PALETTES[ spec.palette ];
		const geos = [];
		for ( let v = 0; v < VARIANTS; v ++ ) geos.push( BUILDERS[ spec.type ]( seed + ti * 13 + v * 7 ) );
		const material = makeMaterial( spec.type );
		anchors[ spec.type ] ??= [];
		const buckets = new Map(); // clé cellule-variante → tableau d'instances
		const area = ( bounds * 2 ) ** 2;
		const childrenPer = 7;
		const parents = Math.round( area * spec.density * density / childrenPer );

		function emit( x, y, z, onWall ) {

			const s = T.scale[ 0 ] + ( T.scale[ 1 ] - T.scale[ 0 ] ) * rng() * rng();
			// Sur la paroi, les colonies poussent vers le large ; ailleurs, plutôt vers la lumière.
			up.set( nrm[ 0 ], nrm[ 1 ], nrm[ 2 ] ).lerp( Y, onWall ? 0.35 : 1 - T.up ).normalize();
			q.setFromUnitVectors( Y, up );
			q2.setFromAxisAngle( Y, spec.type === 'fan' ? 0.35 + ( rng() - 0.5 ) * 0.5 : rng() * Math.PI * 2 );
			q.multiply( q2 );
			p3.set( x, y, z ).addScaledVector( up, - 0.05 * s );
			s3.set( s, s * ( 0.8 + rng() * 0.4 ), s );
			m4.compose( p3, q, s3 );
			const pc = palette[ Math.floor( rng() * palette.length ) ];
			const k = 0.8 + rng() * 0.4;
			col.setRGB( pc[ 0 ] * k, pc[ 1 ] * k, pc[ 2 ] * k );

			const cx = Math.floor( ( x + bounds ) / cellSize ), cz = Math.floor( ( z + bounds ) / cellSize );
			const variant = Math.floor( rng() * VARIANTS );
			const key = ( cz * cellsPerSide + cx ) * VARIANTS + variant;
			if ( ! buckets.has( key ) ) buckets.set( key, [] );
			buckets.get( key ).push( m4.clone(), col.clone() );

			anchors[ spec.type ].push( x, y, z, s );
			if ( T.collide ) {

				const c = T.collide[ 0 ] * s;
				colliders.push( x + up.x * c, y + up.y * c, z + up.z * c, T.collide[ 1 ] * s );

			}

		}

		// Jardin : disque plus dense autour du départ, où le joueur commence sa plongée.
		const G = cfg.garden;
		const extra = G ? Math.round( Math.PI * G.radius * G.radius * spec.density * density * ( spec.gardenBoost ?? G.boost ) / childrenPer ) : 0;
		for ( let pi = 0; pi < parents + extra; pi ++ ) {

			const inGarden = pi >= parents;
			let px, pz;
			if ( inGarden ) {

				const r = G.radius * Math.sqrt( rng() ), a = rng() * Math.PI * 2;
				px = G.x + Math.cos( a ) * r; pz = G.z + Math.sin( a ) * r;

			} else {

				px = ( rng() - 0.5 ) * bounds * 2;
				pz = ( rng() - 0.5 ) * bounds * 2;

			}

			// Zones de dominance : l'espèce est absente là où le bruit de zone est bas (sauf au jardin).
			const dom = fbm2( zone, px * 0.02, pz * 0.02, 2 );
			if ( ! inGarden && dom < ( spec.clump - 0.5 ) * 0.8 ) continue;
			const n = 1 + Math.floor( rng() * childrenPer * 2 );
			const spread = 1 + rng() * 2.5;
			for ( let c = 0; c < n; c ++ ) {

				const x = px + ( rng() + rng() - 1 ) * spread;
				const z = pz + ( rng() + rng() - 1 ) * spread;
				if ( Math.abs( x ) > bounds || Math.abs( z ) > bounds ) continue;
				const y = hf.height( x, z );
				const depth = - y;
				if ( depth < spec.depth[ 0 ] || depth > spec.depth[ 1 ] ) continue;
				hf.normal( x, z, nrm );
				const slope = 1 - nrm[ 1 ];
				if ( slope > ( spec.maxSlope ?? 1 ) || slope < ( spec.minSlope ?? 0 ) ) continue;
				const sand = hf.sandiness( x, z );
				if ( spec.onSand ? sand < 0.35 + rng() * 0.2 : spec.type !== 'rock' && sand > 0.7 + rng() * 0.25 ) continue;

				emit( x, y, z, false );

			}

		}

		// Paroi du tombant : échantillonnage en (x, profondeur), car vue de dessus une paroi
		// verticale n'a presque pas de surface. On retrouve z par dichotomie sur le relief.
		if ( spec.wall ) {

			const d0 = Math.max( spec.depth[ 0 ], 12 ), d1 = Math.min( spec.depth[ 1 ], 42 );
			const count = Math.round( spec.wall * density * bounds * 2 * Math.max( 0, d1 - d0 ) );
			for ( let i = 0; i < count; i ++ ) {

				const x = ( rng() - 0.5 ) * bounds * 2;
				const yT = - ( d0 + ( d1 - d0 ) * rng() );
				if ( fbm2( zone, x * 0.05, yT * 0.08, 2 ) < ( spec.clump - 0.5 ) * 0.8 ) continue;
				const zWall = - hf.wallDistance( x, 0 );
				let lo = zWall - 8, hi = zWall + 12;
				if ( hf.height( x, lo ) < yT || hf.height( x, hi ) > yT ) continue;
				for ( let it = 0; it < 14; it ++ ) {

					const mid = ( lo + hi ) / 2;
					if ( hf.height( x, mid ) > yT ) lo = mid; else hi = mid;

				}

				const z = ( lo + hi ) / 2;
				hf.normal( x, z, nrm );
				if ( nrm[ 1 ] > 0.6 ) continue; // pas une paroi ici
				emit( x, hf.height( x, z ), z, true );

			}

		}

		for ( const [ key, list ] of buckets ) {

			const variant = key % VARIANTS;
			const cellKey = ( key - variant ) / VARIANTS;
			const count = list.length / 2;
			const mesh = new THREE.InstancedMesh( geos[ variant ], material, count );
			mesh.name = `coral.${spec.type}.${cellKey}`;
			for ( let i = 0; i < count; i ++ ) {

				mesh.setMatrixAt( i, list[ i * 2 ] );
				mesh.setColorAt( i, list[ i * 2 + 1 ] );

			}

			mesh.computeBoundingSphere();
			total += count;
			if ( ! cells.has( cellKey ) ) {

				const cx = cellKey % cellsPerSide, cz = Math.floor( cellKey / cellsPerSide );
				cells.set( cellKey, {
					center: new THREE.Vector3( - bounds + ( cx + 0.5 ) * cellSize, 0, - bounds + ( cz + 0.5 ) * cellSize ),
					meshes: []
				} );

			}

			cells.get( cellKey ).meshes.push( mesh );
			group.add( mesh );

		}

	} );

	// Grille d'accès aux sphères de collision (cases de 4 m).
	const colArr = new Float32Array( colliders );
	const grid = new Map();
	const G = 4;
	for ( let i = 0; i < colArr.length; i += 4 ) {

		const r = colArr[ i + 3 ];
		for ( let gx = Math.floor( ( colArr[ i ] - r ) / G ); gx <= Math.floor( ( colArr[ i ] + r ) / G ); gx ++ ) {

			for ( let gz = Math.floor( ( colArr[ i + 2 ] - r ) / G ); gz <= Math.floor( ( colArr[ i + 2 ] + r ) / G ); gz ++ ) {

				const k = gx * 10007 + gz;
				if ( ! grid.has( k ) ) grid.set( k, [] );
				grid.get( k ).push( i );

			}

		}

	}

	const halfDiag = cellSize * 0.7072;
	return {
		group,
		total,
		anchors,
		colliders: { data: colArr, grid, cell: G },
		update( cameraPos ) {

			// Culling par distance : au-delà de la visibilité, l'eau a tout effacé.
			const limit = visibility * 1.35 + halfDiag;
			for ( const cell of cells.values() ) {

				const dx = cell.center.x - cameraPos.x, dz = cell.center.z - cameraPos.z;
				const vis = dx * dx + dz * dz < limit * limit;
				for ( let i = 0; i < cell.meshes.length; i ++ ) cell.meshes[ i ].visible = vis;

			}

		}
	};

}
