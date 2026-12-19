// Comportement des animaux remarquables (pur JavaScript, testé avec node --test).
// Machine à états : errer (swim / patrol), se nourrir (graze), se reposer (rest), curieux,
// fuir (flee), remonter respirer (breathe), boucles de nourrissage dans la lumière la nuit (feed).
// Un animal peut suivre un meneur (leader : groupe de dauphins) à une place fixe (offset). Trajectoires lissées : accélération et virage bornés.
// Réaction au plongeur selon la distance, sa vitesse, sa lampe et ses bulles (noise).

import { createRng } from '../core/rng.js';

// Archétypes de comportement. Un monde choisit un archétype (kind) et peut en régler les valeurs
// (tune) sans toucher au moteur. rests : part des pauses passées à brouter ou se reposer au fond ;
// lampShy : sensibilité à la lampe ; wall : patrouille le long du tombant.
export const KINDS = {
	// Tortue : broute, se repose au fond, remonte respirer, se laisse approcher doucement.
	turtle: { cruise: 0.3, fast: 1.1, clear: 0.45, fear: 3, curious: 6, curiousChance: 0.35, breath: [ 150, 260 ], depth: [ 0, 30 ], turn: 0.8, rests: 1 },
	// Grand poisson curieux (napoléon…) : patrouille son territoire, vient voir le plongeur de près.
	napoleon: { cruise: 0.3, fast: 0.9, clear: 1.2, fear: 2.5, curious: 12, curiousChance: 0.8, depth: [ 5, 22 ], turn: 0.7 },
	// Requin de récif : patrouille le long du tombant, garde ses distances, n'aime pas la lampe.
	shark: { cruise: 0.6, fast: 1.4, clear: 3, fear: 4, keepAway: 6, depth: [ 14, 34 ], turn: 0.6, wall: true, lampShy: 2 },
	// Raie : plane au-dessus du sable, à bonne distance du plongeur.
	ray: { cruise: 0.55, fast: 1.5, clear: 1.4, fear: 3.5, keepAway: 4, depth: [ 3, 28 ], turn: 0.45 },
	// Poisson de fond (requin nourrice…) : passe l'essentiel du jour posé au fond.
	bottom: { cruise: 0.3, fast: 0.9, clear: 0.3, fear: 1.8, depth: [ 4, 30 ], turn: 0.7, rests: 0.8, restOnly: true, restTime: [ 60, 150 ] },
	// Cétacé en groupe (dauphins) : rapide, près de la surface, respire souvent, passe voir le plongeur.
	pod: { cruise: 1.3, fast: 3, clear: 3, fear: 2.5, curious: 12, curiousChance: 0.4, depth: [ 1, 12 ], turn: 0.9, breath: [ 30, 70 ] }
};
KINDS.curious = KINDS.napoleon;
KINDS.patrol = KINDS.shark;

/** Crée un animal. home : { x, z, radius }. */
export function createAnimal( kind, home, seed, heightAt, tune = null ) {

	const K = tune ? { ...KINDS[ kind ], ...tune } : KINDS[ kind ];
	const rng = createRng( seed );
	const a = rng() * Math.PI * 2;
	const x = home.x + Math.cos( a ) * home.radius * 0.3, z = home.z + Math.sin( a ) * home.radius * 0.3;
	const floor = heightAt( x, z );
	const y = Math.min( - K.depth[ 0 ] - 1, floor + K.clear + 2 );
	return {
		kind, K, home, rng,
		x, y: Math.max( y, floor + K.clear ), z, vx: 0, vy: 0, vz: 0, speed: 0,
		state: K.wall ? 'patrol' : 'swim', timer: 5 + rng() * 10,
		tx: x, ty: y, tz: z, hold: 0, cooldown: 0,
		breath: K.breath ? K.breath[ 0 ] + rng() * ( K.breath[ 1 ] - K.breath[ 0 ] ) : Infinity
	};

}

function pickWaypoint( a, env ) {

	const { home, K, rng } = a;
	if ( K.wall ) {

		// Le long du tombant, à quelques mètres de la paroi, à une profondeur de patrouille.
		const x = home.x + ( rng() - 0.5 ) * 2 * home.radius;
		const depth = K.depth[ 0 ] + rng() * ( K.depth[ 1 ] - K.depth[ 0 ] );
		a.tx = x; a.tz = env.wallZ( x ) + 5 + rng() * 6; a.ty = - depth;

	} else {

		const r = home.radius * Math.sqrt( rng() ), t = rng() * Math.PI * 2;
		a.tx = home.x + Math.cos( t ) * r; a.tz = home.z + Math.sin( t ) * r;
		const floor = env.height( a.tx, a.tz );
		a.ty = Math.min( - K.depth[ 0 ] - 0.5, floor + K.clear + 1 + rng() * 3 );

	}

}

/** Lumière (env.lights) à portée du territoire de l'animal, ou null. */
function nearestLight( a, env ) {

	let best = null, bd = a.home.radius + 40;
	for ( const L of env.lights || [] ) {

		const d = Math.hypot( L.x - a.x, L.z - a.z );
		if ( d < bd ) { bd = d; best = L; }

	}

	return best;

}

function setState( a, state, env ) {

	const { K, rng } = a;
	a.state = state;
	a.hold = 0;
	a.looping = false;
	if ( state === 'swim' || state === 'patrol' ) { a.timer = 15 + rng() * 25; pickWaypoint( a, env ); }
	else if ( state === 'graze' || state === 'rest' ) {

		const rt = K.restTime || [ 25, 55 ];
		a.timer = state === 'rest' ? rt[ 0 ] + rng() * ( rt[ 1 ] - rt[ 0 ] ) : 20 + rng() * 25;
		const r = 4 * rng(), t = rng() * Math.PI * 2;
		a.tx = a.x + Math.cos( t ) * r; a.tz = a.z + Math.sin( t ) * r;
		a.ty = env.height( a.tx, a.tz ) + K.clear * ( state === 'rest' ? 0.6 : 1.2 );

	} else if ( state === 'feed' ) {

		// Une série de boucles à une place autour de la lumière, puis une autre place.
		a.timer = 15 + rng() * 20;
		a.looping = false;
		const t = rng() * Math.PI * 2;
		a.loopDir = [ Math.cos( t ), Math.sin( t ) ];
		const o = rng() * Math.PI * 2, r = rng() * 2.5;
		a.loopOff = [ Math.cos( o ) * r, Math.sin( o ) * r ];
		a.loopR = 1.8 + rng() * 0.8;
		a.loopH = a.loopR + 1.2 + rng() * 1.5;
		// Reprendre la boucle au point le plus proche de l'animal.
		a.theta = Math.atan2( a.y - a.light.y - a.loopH, ( a.x - a.light.x ) * a.loopDir[ 0 ] + ( a.z - a.light.z ) * a.loopDir[ 1 ] );

	} else if ( state === 'flee' ) a.timer = 6 + rng() * 4;
	else if ( state === 'curious' ) a.timer = 10 + rng() * 12;
	else if ( state === 'breathe' ) a.timer = 60;

}

/**
 * Avance l'animal de dt secondes.
 * env : { height(x,z), wallZ(x), bounds, player:{ x,y,z, speed, lamp, noise }, night, lights:[{x,y,z}] }
 */
export function stepAnimal( a, dt, env ) {

	const { K, rng } = a;
	const P = env.player;
	const px = a.x - P.x, py = a.y - P.y, pz = a.z - P.z;
	const d = Math.hypot( px, py, pz ) || 1e-3;
	a.cooldown = Math.max( 0, a.cooldown - dt );

	// Menace : plongeur rapide et proche, grosses bulles tout près, lampe dans les yeux (requin).
	const fearR = K.fear + P.speed * 2.5 + P.lamp * ( K.lampShy ?? 0.5 );
	const threat = ( P.speed > 0.9 && d < fearR ) || ( P.noise > 0.7 && d < 3 ) || d < 1.2;
	if ( threat && a.state !== 'flee' && a.state !== 'breathe' ) { setState( a, 'flee', env ); a.cooldown = 40; }

	// Curiosité : plongeur lent, à portée, et l'animal n'a pas eu peur récemment.
	if ( K.curious && ( a.state === 'swim' || a.state === 'graze' ) && a.cooldown === 0 && d < K.curious && P.speed < 0.5 ) {

		if ( rng() < K.curiousChance * dt * 0.3 ) setState( a, 'curious', env );

	}

	a.timer -= dt;
	a.breath -= dt;
	let speed = K.cruise;
	switch ( a.state ) {

		case 'flee':
			a.tx = a.x + px / d * 10; a.ty = a.y + py / d * 3; a.tz = a.z + pz / d * 10;
			speed = K.fast;
			if ( a.timer < 0 ) setState( a, K.wall ? 'patrol' : 'swim', env );
			break;
		case 'curious': {

			// Se place à 2,5 m du plongeur, sur le côté, en tournant lentement autour de lui.
			const ang = Math.atan2( pz, px ) + dt * 0.15;
			a.tx = P.x + Math.cos( ang ) * 2.6; a.tz = P.z + Math.sin( ang ) * 2.6; a.ty = P.y - 0.3;
			speed = K.cruise * 0.8;
			if ( a.timer < 0 || d > K.curious * 1.5 ) { a.cooldown = 30; setState( a, 'swim', env ); }
			break;

		}

		case 'feed': {

			// Boucles verticales au-dessus d'une lumière (manta qui filtre le plancton attiré).
			const L = a.light;
			if ( a.looping ) a.theta += dt * K.cruise * 1.7 / a.loopR; // en approche : point d'entrée fixe
			const c = Math.cos( a.theta ), s = Math.sin( a.theta );
			a.tx = L.x + a.loopOff[ 0 ] + c * a.loopR * a.loopDir[ 0 ];
			a.tz = L.z + a.loopOff[ 1 ] + c * a.loopR * a.loopDir[ 1 ];
			a.ty = L.y + a.loopH + s * a.loopR;
			if ( a.looping || Math.hypot( a.tx - a.x, a.ty - a.y, a.tz - a.z ) < 2 ) {

				// Sur la boucle : trajectoire imposée, vitesse déduite (orientation complète, dos en bas en haut).
				a.looping = true;
				const k = Math.min( 1, dt * 4 );
				const nx = a.x + ( a.tx - a.x ) * k, ny = a.y + ( a.ty - a.y ) * k, nz = a.z + ( a.tz - a.z ) * k;
				if ( dt > 0 ) { a.vx = ( nx - a.x ) / dt; a.vy = ( ny - a.y ) / dt; a.vz = ( nz - a.z ) / dt; }
				a.x = nx; a.y = ny; a.z = nz;
				a.speed = Math.hypot( a.vx, a.vy, a.vz );
				if ( a.timer < 0 || ! env.night ) setState( a, env.night ? 'feed' : 'swim', env );
				return a;

			}

			speed = K.cruise * 1.5;
			if ( ! env.night ) setState( a, 'swim', env );
			break;

		}

		case 'breathe':
			a.tx = a.x + a.vx; a.tz = a.z + a.vz; a.ty = - 0.3;
			speed = K.cruise * 1.2;
			if ( a.y > - 0.7 ) a.hold += dt;
			if ( a.hold > 4 || a.timer < 0 ) { a.breath = K.breath[ 0 ] + rng() * ( K.breath[ 1 ] - K.breath[ 0 ] ); setState( a, 'swim', env ); }
			break;
		case 'graze':
		case 'rest':
			speed = a.state === 'rest' ? 0.08 : 0.12;
			if ( a.timer < 0 ) setState( a, 'swim', env );
			break;
		default: // swim, patrol
			if ( a.leader ) {

				// Place fixe dans le groupe, dans le repère du meneur (cap horizontal).
				const l = a.leader, h = Math.hypot( l.vx, l.vz ) || 1;
				const fx = l.vx / h, fz = l.vz / h;
				a.tx = l.x + fz * a.offset[ 0 ] + fx * a.offset[ 2 ];
				a.tz = l.z - fx * a.offset[ 0 ] + fz * a.offset[ 2 ];
				a.ty = l.y + a.offset[ 1 ];
				speed = Math.min( K.fast, l.speed + Math.hypot( a.tx - a.x, a.tz - a.z ) * 0.5 );
				break;

			}

			if ( K.feeder && env.night ) {

				const L = nearestLight( a, env );
				if ( L ) { a.light = L; setState( a, 'feed', env ); break; }

			}

			if ( Math.hypot( a.tx - a.x, a.tz - a.z ) < 2.5 ) pickWaypoint( a, env );
			if ( a.timer < 0 ) {

				if ( K.rests && rng() < K.rests ) setState( a, K.restOnly || rng() < 0.5 ? 'rest' : 'graze', env );
				else setState( a, a.state, env );

			}

	}

	if ( a.breath < 0 && a.state !== 'flee' && a.state !== 'breathe' ) setState( a, 'breathe', env );

	// Pilotage : vitesse voulue vers la cible (ralentit à l'arrivée), accélération bornée.
	let dx = a.tx - a.x, dy = a.ty - a.y, dz = a.tz - a.z;
	const dist = Math.hypot( dx, dy, dz ) || 1e-3;
	const want = speed * Math.min( 1, dist / 1.5 );
	// Vertical piloté à part : rejoindre la profondeur voulue même si la cible est loin.
	const vmax = Math.max( 0.2, speed * ( K.wall ? 0.35 : 0.7 ) );
	dy = Math.max( - vmax, Math.min( vmax, dy * 0.4 ) );
	dx = dx / dist * want; dz = dz / dist * want;
	if ( K.keepAway && d < K.keepAway ) { dx += px / d * 0.6; dz += pz / d * 0.6; }
	const k = Math.min( 1, dt * K.turn );
	a.vx += ( dx - a.vx ) * k; a.vy += ( dy - a.vy ) * k; a.vz += ( dz - a.vz ) * k;

	// Fond (avec anticipation), surface, limites du monde.
	const floor = Math.max( env.height( a.x, a.z ), env.height( a.x + a.vx * 2, a.z + a.vz * 2 ) );
	const minY = floor + ( a.state === 'rest' || a.state === 'graze' ? K.clear * 0.5 : K.clear );
	if ( a.y < minY ) a.vy += ( minY - a.y ) * Math.min( 1, dt * 3 );
	a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
	a.y = Math.min( Math.max( a.y, env.height( a.x, a.z ) + 0.15 ), - 0.25 );
	const b = env.bounds;
	a.x = Math.max( - b, Math.min( b, a.x ) ); a.z = Math.max( - b, Math.min( b, a.z ) );
	a.speed = Math.hypot( a.vx, a.vy, a.vz );
	return a;

}
