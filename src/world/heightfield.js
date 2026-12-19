// Relief à graine fixe : grandes formes (profil du tombant, pinacles) puis bruit de détail.
// Pur JavaScript (sans Three.js) : partagé par le rendu, la collision et le worker des poissons.

import { createSimplex2, fbm2 } from './noise.js';

function smooth( t ) {

	return t * t * ( 3 - 2 * t );

}

/** Interpolation lissée d'un profil [[t, y], ...] trié par t croissant. */
export function sampleProfile( profile, t ) {

	if ( t <= profile[ 0 ][ 0 ] ) return profile[ 0 ][ 1 ];
	for ( let i = 1; i < profile.length; i ++ ) {

		const [ t1, y1 ] = profile[ i ];
		if ( t <= t1 ) {

			const [ t0, y0 ] = profile[ i - 1 ];
			return y0 + ( y1 - y0 ) * smooth( ( t - t0 ) / ( t1 - t0 ) );

		}

	}

	return profile[ profile.length - 1 ][ 1 ];

}

// Maximum lissé (fusion douce des pinacles avec le fond).
function smoothMax( a, b, k ) {

	const h = Math.max( k - Math.abs( a - b ), 0 ) / k;
	return Math.max( a, b ) + h * h * k * 0.25;

}

/**
 * Crée l'échantillonneur de relief d'un monde.
 * @returns {{ height(x,z):number, normal(x,z,out):number[], wallDistance(x,z):number, sandiness(x,z):number }}
 */
export function createHeightfield( terrainConfig, seed ) {

	const { profile, wall, pinnacles, detail } = terrainConfig;
	const sandBands = terrainConfig.sandBands || [ [ - 1e9, - 75 ] ];
	// Sillons de sable perpendiculaires au bord (« éperons et sillons ») : entre les distances
	// signées from et to, tous les spacing m, largeur relative width, creusés de depth m.
	const grooves = terrainConfig.grooves || null;
	// Tunnels (tubes de lave) : chemins [[x, z], …] et rayon ; le fond qu'ils couvrent est à
	// l'ombre (moins de lumière) et sans flore. Segments précalculés.
	const tubes = ( terrainConfig.tubes || [] ).map( ( t ) => {

		const xs = t.points.map( ( p ) => p[ 0 ] ), zs = t.points.map( ( p ) => p[ 1 ] );
		const m = t.radius + 4;
		return { radius: t.radius, pts: t.points, box: [ Math.min( ...xs ) - m, Math.min( ...zs ) - m, Math.max( ...xs ) + m, Math.max( ...zs ) + m ] };

	} );
	const nWall = createSimplex2( seed + 11 );
	const nDetail = createSimplex2( seed + 23 );
	const nSand = createSimplex2( seed + 37 );

	function wallDistance( x, z ) {

		const line = wall.z + wall.amplitude * Math.sin( x * wall.frequency ) + wall.noise * fbm2( nWall, x * 0.015, 0.5, 3 );
		// Éperons et sillons : le bord du récif avance et recule tous les 10 à 20 m.
		const spurs = ( wall.spurs || 0 ) * fbm2( nWall, x * ( wall.spurScale || 0.1 ), 7.5, 2 );
		return z - line - spurs;

	}

	// 0 hors sillon, 1 au fond d'un sillon.
	function groove( x, z, t ) {

		if ( ! grooves || t < grooves.from - 15 || t > grooves.to + 15 ) return 0;
		const fade = Math.min( smooth( Math.min( Math.max( ( t - grooves.from ) / 15, 0 ), 1 ) ), smooth( Math.min( Math.max( ( grooves.to - t ) / 15, 0 ), 1 ) ) );
		// Sillons légèrement sinueux : la phase dérive avec la distance au bord.
		const u = x / grooves.spacing + 0.6 * fbm2( nSand, x * 0.01 + 40, t * 0.012, 2 );
		const f = Math.abs( u - Math.round( u ) ) * 2; // 0 au centre du sillon, 1 sur l'éperon
		return fade * smooth( Math.min( Math.max( ( grooves.width - f ) / ( grooves.width * 0.5 ), 0 ), 1 ) );

	}

	// 0 = roche/récif, 1 = sable.
	function sandiness( x, z ) {

		const t = wallDistance( x, z );
		const patches = fbm2( nSand, x * 0.025, z * 0.025, 3 );
		// Bandes de sable (lagon…) le long du profil, pied du tombant ; ailleurs roche avec poches de sable.
		let lagoon = 0;
		for ( let i = 0; i < sandBands.length; i ++ ) {

			const [ t0, t1 ] = sandBands[ i ];
			const k = Math.min( smooth( Math.min( Math.max( ( t - t0 ) / 20, 0 ), 1 ) ), smooth( Math.min( Math.max( ( t1 - t ) / 20, 0 ), 1 ) ) );
			if ( k > lagoon ) lagoon = k;

		}

		const talus = smooth( Math.min( Math.max( ( t - 8 ) / 10, 0 ), 1 ) );
		const pockets = smooth( Math.min( Math.max( ( patches - 0.15 ) * 3, 0 ), 1 ) );
		return Math.min( 1, Math.max( lagoon, talus, pockets, groove( x, z, t ) ) );

	}

	// Pinacles définis par leur hauteur au-dessus du fond local (rise) : sommet calculé ici.
	const peaks = pinnacles.map( ( p ) => ( p.rise !== undefined
		? { ...p, top: sampleProfile( profile, wallDistance( p.x, p.z ) ) + p.rise } : p ) );

	function height( x, z ) {

		const t = wallDistance( x, z );
		let y = sampleProfile( profile, t );
		// Sous un tunnel et autour : fond aplani (pas de sillon ni de gros relief sous la voûte).
		const flat = tubes.length ? covered( x, z, 2.5 ) : 0;
		if ( grooves ) y -= grooves.depth * groove( x, z, t ) * ( 1 - flat );

		for ( let i = 0; i < peaks.length; i ++ ) {

			const p = peaks[ i ];
			const dx = x - p.x;
			const dz = z - p.z;
			const d = Math.sqrt( dx * dx + dz * dz ) / p.radius;
			const cone = p.top - Math.max( 0, d - 0.35 ) * p.radius * 1.6;
			y = smoothMax( y, cone, 3 );

		}

		const sand = sandiness( x, z );
		const amp = ( detail.amplitude * ( 1 - sand ) + detail.sandAmplitude * sand ) * ( 1 - 0.8 * flat );
		y += amp * fbm2( nDetail, x * detail.scale, z * detail.scale, 4 );
		// Détail fin du récif (blocs, rainures), atténué sur le sable.
		if ( detail.fine ) y += detail.fine * ( 1 - sand * 0.8 ) * fbm2( nDetail, x * detail.fineScale + 31, z * detail.fineScale - 17, 2 );
		return Math.min( y, - 0.8 );

	}

	function normal( x, z, out ) {

		const e = 0.6;
		const hx = height( x + e, z ) - height( x - e, z );
		const hz = height( x, z + e ) - height( x, z - e );
		let nx = - hx, ny = 2 * e, nz = - hz;
		const l = Math.sqrt( nx * nx + ny * ny + nz * nz );
		out[ 0 ] = nx / l; out[ 1 ] = ny / l; out[ 2 ] = nz / l;
		return out;

	}

	/** Plongeur sous la voûte d'un tunnel : couverture (0 à 1) si y est sous le haut du tunnel. */
	function enclosed( x, y, z ) {

		const c = tubes.length ? covered( x, z ) : 0;
		return c > 0 && y < height( x, z ) + roofOf * 1.3 ? c : 0;

	}

	let roofOf = 0; // rayon du dernier tunnel trouvé par covered()

	/** 1 sous un tunnel (élargi de extra m), 0 dehors ; transition sur 1 m au bord. */
	function covered( x, z, extra = 0 ) {

		let best = 0;
		for ( const t of tubes ) for ( let i = 1; i < t.pts.length; i ++ ) {

			if ( x < t.box[ 0 ] || z < t.box[ 1 ] || x > t.box[ 2 ] || z > t.box[ 3 ] ) break;
			const [ ax, az ] = t.pts[ i - 1 ], [ bx, bz ] = t.pts[ i ];
			const dx = bx - ax, dz = bz - az;
			const u = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz ) ) );
			const d = Math.hypot( x - ax - dx * u, z - az - dz * u );
			const c = smooth( Math.min( Math.max( t.radius + extra - d, 0 ), 1 ) );
			if ( c > best ) { best = c; roofOf = t.radius; }

		}

		return best;

	}

	return { height, normal, wallDistance, sandiness, covered, enclosed, colors: terrainConfig.colors || null };

}
