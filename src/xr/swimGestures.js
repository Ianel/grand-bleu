// Nage par gestes des bras (JS pur, testé). Main fermée (gâchette latérale tenue), la main qui
// pousse l'eau propulse le plongeur dans le sens opposé, comme une brasse : tirer vers soi fait
// avancer, pousser vers le bas fait monter. Main ouverte : aucun effet (retour du bras).
// Les positions de main sont exprimées dans le repère du joueur orienté comme le monde, sans la
// translation du joueur (sinon le déplacement du plongeur nourrirait sa propre poussée).

const GAIN = 2.2;        // accélération (m/s²) par m/s de main
const MAX_ACCEL = 2.6;   // plafond, comme les palmes en sprint
const MAX_HAND = 3;      // m/s : au-delà, saut de suivi plutôt que geste

export function createSwimGestures() {

	const hands = [ { held: false, x: 0, y: 0, z: 0, ok: false }, { held: false, x: 0, y: 0, z: 0, ok: false } ];
	const thrust = { x: 0, y: 0, z: 0 };
	let effort = 0;

	return {
		thrust,
		get effort() {

			return effort;

		},
		/**
		 * dt (s) ; input[i] = { held, x, y, z } ou null (main absente). Renvoie thrust (m/s²,
		 * repère monde) ; effort (0 à 1) sert à la respiration.
		 */
		update( dt, input ) {

			let tx = 0, ty = 0, tz = 0, active = 0;
			for ( let i = 0; i < 2; i ++ ) {

				const h = hands[ i ], s = input[ i ];
				if ( ! s ) { h.ok = false; continue; }
				if ( h.ok && h.held && s.held && dt > 0 ) {

					const vx = ( s.x - h.x ) / dt, vy = ( s.y - h.y ) / dt, vz = ( s.z - h.z ) / dt;
					const v = Math.hypot( vx, vy, vz );
					if ( v < MAX_HAND ) { tx -= vx * GAIN; ty -= vy * GAIN; tz -= vz * GAIN; active += Math.min( 1, v / 1.2 ); }

				}

				h.x = s.x; h.y = s.y; h.z = s.z; h.held = s.held; h.ok = true;

			}

			const a = Math.hypot( tx, ty, tz );
			const k = a > MAX_ACCEL ? MAX_ACCEL / a : 1;
			// Lissage court (une main suivie à 72 Hz est un peu bruitée).
			const m = dt > 0 ? Math.min( 1, dt * 20 ) : 0;
			thrust.x += ( tx * k - thrust.x ) * m;
			thrust.y += ( ty * k - thrust.y ) * m;
			thrust.z += ( tz * k - thrust.z ) * m;
			effort += ( Math.min( 1, active / 2 ) - effort ) * Math.min( 1, dt * 2 );
			return thrust;

		},
		reset() {

			thrust.x = thrust.y = thrust.z = 0;
			for ( const h of hands ) h.ok = false;

		}
	};

}
