// Placement de la flore d'une zone (pur JavaScript, exécuté dans le worker des zones).
// Espèces dominantes (bruit de zone), colonies (processus de Thomas : parents puis enfants
// groupés), selon profondeur, pente et sable. Paroi du tombant échantillonnée à part.
// Déterministe : une zone donne toujours le même résultat, quel que soit l'ordre de chargement.

import { createRng } from '../core/rng.js';
import { createSimplex2, fbm2 } from './noise.js';
import { TYPES, PALETTES } from './floraTypes.js';

const CHILDREN = 7;

// Matrice 4×4 (ordre colonne, comme Three.js) : position, axe « haut », rotation autour de cet axe, échelle.
function compose( out, o, px, py, pz, ux, uy, uz, yaw, sx, sy, sz ) {

	// q1 : rotation de Y vers u ; q2 : rotation autour de Y ; q = q1 · q2.
	let ax = uz, ay = 0, az = - ux, aw = 1 + uy;
	if ( aw < 1e-6 ) { ax = 1; ay = 0; az = 0; aw = 0; }
	const al = Math.hypot( ax, ay, az, aw );
	ax /= al; ay /= al; az /= al; aw /= al;
	const s = Math.sin( yaw / 2 ), c = Math.cos( yaw / 2 );
	const qx = ax * c - az * s;
	const qy = ay * c + aw * s;
	const qz = az * c + ax * s;
	const qw = aw * c - ay * s;
	const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
	const xx = qx * x2, xy = qx * y2, xz = qx * z2;
	const yy = qy * y2, yz = qy * z2, zz = qz * z2;
	const wx = qw * x2, wy = qw * y2, wz = qw * z2;
	out[ o ] = ( 1 - ( yy + zz ) ) * sx; out[ o + 1 ] = ( xy + wz ) * sx; out[ o + 2 ] = ( xz - wy ) * sx; out[ o + 3 ] = 0;
	out[ o + 4 ] = ( xy - wz ) * sy; out[ o + 5 ] = ( 1 - ( xx + zz ) ) * sy; out[ o + 6 ] = ( yz + wx ) * sy; out[ o + 7 ] = 0;
	out[ o + 8 ] = ( xz + wy ) * sz; out[ o + 9 ] = ( yz - wx ) * sz; out[ o + 10 ] = ( 1 - ( xx + yy ) ) * sz; out[ o + 11 ] = 0;
	out[ o + 12 ] = px; out[ o + 13 ] = py; out[ o + 14 ] = pz; out[ o + 15 ] = 1;

}

function zoneSeed( seed, ti, ix, iz ) {

	return ( ( seed * 31 + ti * 977 ) ^ Math.imul( ix + 1000, 73856093 ) ^ Math.imul( iz + 1000, 19349663 ) ) >>> 0;

}

/**
 * Place la flore d'une zone carrée [x0, x0 + size] × [z0, z0 + size].
 * @returns {{ types: Object<string,{matrices:Float32Array, colors:Float32Array, count:number}>,
 *   colliders: Float32Array, anchors: Object<string,Float32Array> }}
 */
export function placeZone( hf, cfg, seed, ix, iz, x0, z0, size ) {

	const nrm = [ 0, 0, 0 ];
	const colliders = [];
	const types = {};
	const anchors = {};

	cfg.types.forEach( ( spec, ti ) => {

		const T = TYPES[ spec.type ];
		// Palette nommée (floraTypes.js) ou donnée par le monde ([[r, v, b], …]).
		const palette = Array.isArray( spec.palette ) ? spec.palette : PALETTES[ spec.palette ];
		const typeScale = spec.scale ?? 1;
		const rng = createRng( zoneSeed( seed, ti, ix, iz ) );
		// Clairières (jardin clear: true) : rien d'autre que ce que le jardin y fait pousser.
		const clearings = ( cfg.gardens || [] ).filter( ( g ) => g.clear );
		const zone = createSimplex2( seed + 100 + ti );
		const mats = [], cols = [], anc = [];

		function emit( x, y, z, onWall, scaleMul = 1 ) {

			if ( x < x0 || x >= x0 + size || z < z0 || z >= z0 + size ) return;
			const s = ( T.scale[ 0 ] + ( T.scale[ 1 ] - T.scale[ 0 ] ) * rng() * rng() ) * scaleMul * typeScale;
			// Sur la paroi, les colonies poussent vers le large ; ailleurs, plutôt vers la lumière.
			const k = onWall ? 0.35 : 1 - T.up;
			let ux = nrm[ 0 ] * ( 1 - k ), uy = nrm[ 1 ] * ( 1 - k ) + k, uz = nrm[ 2 ] * ( 1 - k );
			const ul = Math.hypot( ux, uy, uz ) || 1;
			ux /= ul; uy /= ul; uz /= ul;
			const yaw = spec.type === 'fan' ? 0.35 + ( rng() - 0.5 ) * 0.5 : rng() * Math.PI * 2;
			const o = mats.length;
			mats.length += 16;
			compose( mats, o, x - ux * 0.05 * s, y - uy * 0.05 * s, z - uz * 0.05 * s, ux, uy, uz, yaw, s, s * ( 0.8 + rng() * 0.4 ), s );
			const pc = palette[ Math.floor( rng() * palette.length ) ];
			const kc = 0.8 + rng() * 0.4;
			cols.push( pc[ 0 ] * kc, pc[ 1 ] * kc, pc[ 2 ] * kc );
			anc.push( x, y, z, s );
			if ( T.collide ) {

				const c = T.collide[ 0 ] * s;
				colliders.push( x + ux * c, y + uy * c, z + uz * c, T.collide[ 1 ] * s );

			}

		}

		function colony( px, pz, inGarden, allowSand = false, scaleMul = 1 ) {

			// Zones de dominance : l'espèce est absente là où le bruit de zone est bas (sauf au jardin).
			if ( ! inGarden && fbm2( zone, px * 0.02, pz * 0.02, 2 ) < ( spec.clump - 0.5 ) * 0.8 ) return;
			const n = 1 + Math.floor( rng() * CHILDREN * 2 );
			const spread = 1 + rng() * 2.5;
			for ( let c = 0; c < n; c ++ ) {

				const x = px + ( rng() + rng() - 1 ) * spread;
				const z = pz + ( rng() + rng() - 1 ) * spread;
				const y = hf.height( x, z );
				const depth = - y;
				if ( depth < spec.depth[ 0 ] || depth > spec.depth[ 1 ] ) continue;
				hf.normal( x, z, nrm );
				const slope = 1 - nrm[ 1 ];
				if ( slope > ( spec.maxSlope ?? 1 ) || slope < ( spec.minSlope ?? 0 ) ) continue;
				if ( hf.covered( x, z ) > 0.2 ) continue; // pas de flore sous un tunnel
				if ( ! inGarden && clearings.some( ( g ) => Math.hypot( x - g.x, z - g.z ) < g.radius ) ) continue;
				const sand = hf.sandiness( x, z );
				if ( ! allowSand && ( spec.onSand ? sand < 0.35 + rng() * 0.2 : spec.type !== 'rock' && sand > 0.7 + rng() * 0.25 ) ) continue;
				emit( x, y, z, false, scaleMul );

			}

		}

		// Colonies réparties dans la zone (marge de 3 m : les enfants débordent un peu).
		const parents = Math.round( size * size * spec.density / CHILDREN );
		for ( let p = 0; p < parents; p ++ ) colony( x0 - 3 + rng() * ( size + 6 ), z0 - 3 + rng() * ( size + 6 ), false );

		// Jardins : disques plus denses (points d'intérêt). Tirage propre à chaque jardin,
		// identique pour toutes les zones ; chaque zone ne garde que ce qui tombe chez elle.
		for ( const [ gi, g ] of ( cfg.gardens || [] ).entries() ) {

			if ( g.x + g.radius < x0 - 3 || g.x - g.radius > x0 + size + 3 || g.z + g.radius < z0 - 3 || g.z - g.radius > z0 + size + 3 ) continue;
			const grng = createRng( zoneSeed( seed + 7, ti * 31 + gi, 0, 0 ) );
			const boost = g.boost[ spec.type ] ?? g.boost.default ?? 0;
			const extra = Math.round( Math.PI * g.radius * g.radius * spec.density * boost / CHILDREN );
			for ( let p = 0; p < extra; p ++ ) {

				const r = g.radius * Math.sqrt( grng() ), a = grng() * Math.PI * 2;
				const px = g.x + Math.cos( a ) * r, pz = g.z + Math.sin( a ) * r;
				if ( px >= x0 - 3 && px < x0 + size + 3 && pz >= z0 - 3 && pz < z0 + size + 3 ) colony( px, pz, true, g.allowSand && g.allowSand.includes( spec.type ), g.scale?.[ spec.type ] ?? 1 );

			}

		}

		// Paroi du tombant : échantillonnage en (x, profondeur), car vue de dessus une paroi
		// verticale n'a presque pas de surface. On retrouve z par dichotomie sur le relief.
		if ( spec.wall ) {

			const d0 = Math.max( spec.depth[ 0 ], 12 ), d1 = Math.min( spec.depth[ 1 ], 42 );
			const count = Math.round( spec.wall * size * Math.max( 0, d1 - d0 ) );
			for ( let i = 0; i < count; i ++ ) {

				const x = x0 + rng() * size;
				const yT = - ( d0 + ( d1 - d0 ) * rng() );
				if ( fbm2( zone, x * 0.05, yT * 0.08, 2 ) < ( spec.clump - 0.5 ) * 0.8 ) continue;
				const zWall = - hf.wallDistance( x, 0 );
				let lo = zWall - 8, hi = zWall + 12;
				if ( hi < z0 || lo > z0 + size ) continue;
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

		const count = cols.length / 3;
		if ( count > 0 ) {

			types[ spec.type ] = { matrices: new Float32Array( mats ), colors: new Float32Array( cols ), count };
			anchors[ spec.type ] = new Float32Array( anc );

		}

	} );

	return { types, colliders: new Float32Array( colliders ), anchors };

}
