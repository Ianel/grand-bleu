// Algorithme de boids avec grille spatiale (pur JavaScript, sans Three.js).
// Utilisé par boids.worker.js, et directement sur le fil principal en mode ?freeze=1.

import { createRng } from '../core/rng.js';

/**
 * Crée l'état d'un banc.
 * @param {object} cfg - { count, anchor:[x,y,z], radius, depth:[min,max], length, seed,
 *   behavior?: surcharge de P, homes?: [x,y,z,…] abris (poissons territoriaux), aboveFloor?: m }
 * @param {(x:number,z:number)=>number} heightAt - altitude du fond
 */
export function createSchool( cfg, heightAt ) {

	const n = cfg.count;
	const rng = createRng( cfg.seed || 1 );
	const pos = new Float32Array( n * 3 );
	const vel = new Float32Array( n * 3 );
	const P = Object.assign( {}, DEFAULTS, cfg.behavior );
	const homes = cfg.homes && cfg.homes.length >= 3 ? Float32Array.from( cfg.homes ) : null;
	const nh = homes ? homes.length / 3 : 0;
	const spread = homes ? Math.min( 1, cfg.radius ) : 3;
	for ( let i = 0; i < n; i ++ ) {

		// Départ groupé autour de l'ancre (ou de l'abri de chaque poisson).
		const h = homes ? ( i % nh ) * 3 : - 1;
		const ax = homes ? homes[ h ] : cfg.anchor[ 0 ];
		const az = homes ? homes[ h + 2 ] : cfg.anchor[ 2 ];
		const ay = homes ? homes[ h + 1 ] : cfg.aboveFloor ? heightAt( ax, az ) + cfg.aboveFloor : cfg.anchor[ 1 ];
		pos[ i * 3 ] = ax + ( rng() - 0.5 ) * spread * 2;
		pos[ i * 3 + 1 ] = ay + ( rng() - 0.5 ) * spread;
		pos[ i * 3 + 2 ] = az + ( rng() - 0.5 ) * spread * 2;
		vel[ i * 3 ] = 0.4 + rng() * 0.1;
		vel[ i * 3 + 1 ] = 0;
		vel[ i * 3 + 2 ] = ( rng() - 0.5 ) * 0.1;

	}

	const cell = Math.max( 0.5, P.perception );
	return {
		n, pos, vel, cfg, heightAt, rng, P, homes, nh,
		// Ancre du banc ; pour les poissons territoriaux, leur premier abri (non utilisée ensuite).
		anchor: cfg.anchor || ( homes ? [ homes[ 0 ], homes[ 1 ], homes[ 2 ] ] : [ 0, - 5, 0 ] ),
		cell,
		gridSize: 64,
		heads: new Int32Array( 64 * 64 * 4 ).fill( - 1 ),
		next: new Int32Array( n ),
		wander: [ 0, 0, 0 ],
		time: 0,
		player: { x: 0, y: 0, z: 0, fx: 0, fz: - 1, speed: 0, lamp: 0 }
	};

}

// Indice de cellule (grille 3D repliée dans un tableau fixe, collisions de hachage tolérées).
function cellIndex( s, x, y, z ) {

	const g = s.gridSize;
	const ix = ( ( Math.floor( x / s.cell ) % g ) + g ) % g;
	const iz = ( ( Math.floor( z / s.cell ) % g ) + g ) % g;
	const iy = ( ( Math.floor( y / s.cell ) % 4 ) + 4 ) % 4;
	return ( iy * g + iz ) * g + ix;

}

// Comportement par défaut (banc pélagique) ; chaque espèce peut le surcharger (cfg.behavior).
// fear : rayon de fuite = fear[0] + vitesse du plongeur × fear[1] + lampe × fear[2] (m).
// wander : errance individuelle (solitaires) ; floor : distance minimale au fond (m).
export const DEFAULTS = {
	perception: 1.5, separation: 0.45,
	wSep: 2.2, wAli: 1.0, wCoh: 0.6, wHome: 0.25, wFlee: 6.0, wWander: 0,
	cruise: 0.45, maxSpeed: 1.8, minSpeed: 0.2, maxAccel: 2.5,
	fear: [ 1.2, 1.6, 0.8 ], floor: 1.5, drift: 0.6
};

/** Avance la simulation de dt secondes. */
export function stepSchool( s, dt ) {

	const { n, pos, vel, cfg, player, P, homes, nh } = s;
	s.time += dt;

	// Remplissage de la grille.
	s.heads.fill( - 1 );
	for ( let i = 0; i < n; i ++ ) {

		const c = cellIndex( s, pos[ i * 3 ], pos[ i * 3 + 1 ], pos[ i * 3 + 2 ] );
		s.next[ i ] = s.heads[ c ];
		s.heads[ c ] = i;

	}

	// L'ancre dérive lentement : le banc patrouille au lieu de tourner en rond.
	const t = s.time * 0.05;
	const anchor = s.anchor;
	let hx = anchor[ 0 ] + Math.sin( t * 1.3 ) * cfg.radius * P.drift;
	let hz = anchor[ 2 ] + Math.sin( t * 0.9 + 1 ) * cfg.radius * P.drift;
	let hy = cfg.aboveFloor ? s.heightAt( hx, hz ) + cfg.aboveFloor : anchor[ 1 ] + Math.sin( t * 0.7 ) * 2;

	// Banc compagnon : sa zone de vie suit le plongeur (tant qu'il est dans la plage de profondeur),
	// décalée et tournante, pour qu'il nage au milieu des poissons sans qu'ils le collent.
	if ( cfg.escort && - player.y > cfg.depth[ 0 ] - 1 && - player.y < cfg.depth[ 1 ] + 2 ) {

		// Devant le plongeur (fx, fz : direction du regard), en balançant de part et d'autre.
		const side = Math.sin( s.time * 0.09 ) * cfg.escort * 0.7;
		hx = player.x + player.fx * cfg.escort - player.fz * side;
		hz = player.z + player.fz * cfg.escort + player.fx * side;
		hy = player.y + Math.sin( s.time * 0.13 ) * 1.2;

	}

	// Peur : plus le joueur va vite (ou éclaire), plus la distance de fuite grandit.
	const fearRadius = P.fear[ 0 ] + player.speed * P.fear[ 1 ] + player.lamp * P.fear[ 2 ];
	const p2 = P.perception * P.perception;
	const s2 = P.separation * P.separation;

	for ( let i = 0; i < n; i ++ ) {

		const i3 = i * 3;
		const x = pos[ i3 ], y = pos[ i3 + 1 ], z = pos[ i3 + 2 ];
		let sx = 0, sy = 0, sz = 0, ax = 0, ay = 0, az = 0, cx = 0, cy = 0, cz = 0, count = 0;

		for ( let oy = - 1; oy <= 1; oy ++ ) for ( let oz = - 1; oz <= 1; oz ++ ) for ( let ox = - 1; ox <= 1; ox ++ ) {

			let j = s.heads[ cellIndex( s, x + ox * s.cell, y + oy * s.cell, z + oz * s.cell ) ];
			while ( j !== - 1 ) {

				if ( j !== i ) {

					const j3 = j * 3;
					const dx = pos[ j3 ] - x, dy = pos[ j3 + 1 ] - y, dz = pos[ j3 + 2 ] - z;
					const d2 = dx * dx + dy * dy + dz * dz;
					if ( d2 < p2 ) {

						count ++;
						ax += vel[ j3 ]; ay += vel[ j3 + 1 ]; az += vel[ j3 + 2 ];
						cx += dx; cy += dy; cz += dz;
						if ( d2 < s2 && d2 > 1e-6 ) {

							const k = 1 / d2;
							sx -= dx * k; sy -= dy * k; sz -= dz * k;

						}

					}

				}

				j = s.next[ j ];

			}

		}

		let fx = 0, fy = 0, fz = 0;
		if ( count > 0 ) {

			const inv = 1 / count;
			fx += sx * P.wSep * 0.1 + ( ax * inv - vel[ i3 ] ) * P.wAli + cx * inv * P.wCoh;
			fy += sy * P.wSep * 0.1 + ( ay * inv - vel[ i3 + 1 ] ) * P.wAli + cy * inv * P.wCoh;
			fz += sz * P.wSep * 0.1 + ( az * inv - vel[ i3 + 2 ] ) * P.wAli + cz * inv * P.wCoh;

		}

		// Retour vers la zone de vie (ou l'abri propre à chaque poisson, qui y tourne doucement).
		if ( homes ) {

			const h = ( i % nh ) * 3;
			const a = s.time * 0.4 + i * 2.4;
			hx = homes[ h ] + Math.cos( a ) * cfg.radius * 0.5;
			hy = homes[ h + 1 ] + Math.sin( a * 0.7 ) * cfg.radius * 0.25;
			hz = homes[ h + 2 ] + Math.sin( a ) * cfg.radius * 0.5;

		}

		if ( P.wWander > 0 ) {

			// Errance : un cap propre à chaque poisson, qui tourne lentement.
			const a = Math.sin( s.time * 0.05 + i * 1.7 ) * 3 + i;
			fx += Math.cos( a ) * P.wWander;
			fz += Math.sin( a ) * P.wWander;

		}

		fx += ( hx - x ) / cfg.radius * P.wHome;
		fy += ( hy - y ) / cfg.radius * P.wHome * 2;
		fz += ( hz - z ) / cfg.radius * P.wHome;

		// Fond et surface.
		const floor = s.heightAt( x, z );
		if ( y < floor + P.floor ) fy += ( floor + P.floor - y ) * 3;
		if ( y > - cfg.depth[ 0 ] ) fy -= ( y + cfg.depth[ 0 ] ) * 2;
		if ( y < - cfg.depth[ 1 ] ) fy += ( - cfg.depth[ 1 ] - y ) * 0.8;

		// Fuite devant le plongeur.
		const px = x - player.x, py = y - player.y, pz = z - player.z;
		const pd2 = px * px + py * py + pz * pz;
		if ( pd2 < fearRadius * fearRadius && pd2 > 1e-4 ) {

			const pd = Math.sqrt( pd2 );
			const k = ( 1 - pd / fearRadius ) * P.wFlee / pd;
			fx += px * k; fy += py * k * 0.5; fz += pz * k;

		}

		// Limitation de l'accélération puis intégration.
		const fl = Math.sqrt( fx * fx + fy * fy + fz * fz );
		if ( fl > P.maxAccel ) {

			const k = P.maxAccel / fl;
			fx *= k; fy *= k; fz *= k;

		}

		let vx = vel[ i3 ] + fx * dt, vy = vel[ i3 + 1 ] + fy * dt, vz = vel[ i3 + 2 ] + fz * dt;
		vy *= 1 - Math.min( 1, dt * 1.5 ); // les poissons nagent surtout à l'horizontale
		let sp = Math.sqrt( vx * vx + vy * vy + vz * vz );
		// Retour doux vers la vitesse de croisière.
		const target = sp + ( P.cruise - sp ) * Math.min( 1, dt * 0.8 );
		const clamped = Math.min( P.maxSpeed, Math.max( P.minSpeed, target ) );
		if ( sp > 1e-5 ) {

			const k = clamped / sp;
			vx *= k; vy *= k; vz *= k;

		}

		vel[ i3 ] = vx; vel[ i3 + 1 ] = vy; vel[ i3 + 2 ] = vz;

	}

	for ( let i = 0; i < n * 3; i ++ ) pos[ i ] += vel[ i ] * dt;

}
