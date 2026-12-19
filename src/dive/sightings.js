// Observation des espèces (JS pur, testé) : une espèce est « observée » quand le plongeur la
// regarde de façon soutenue (dans un cône étroit, assez près) ou la photographie.
// Les cibles sont des points (x, y, z, distance max) avec un indice d'espèce.

export const GAZE_COS = Math.cos( 9 * Math.PI / 180 );   // cône du regard
export const PHOTO_COS = Math.cos( 16 * Math.PI / 180 ); // cadre de la photo (plus large)
export const HOLD = 1.5;                                 // s de regard soutenu

/** Distance d'observation selon la taille (m) : les petits poissons doivent être vus de près. */
export const sightRange = ( length ) => Math.max( 4, Math.min( 14, length * 14 ) );

/**
 * Cible la plus proche de l'axe du regard. pts : [x, y, z, distMax] × n ; f : direction unitaire.
 * Retourne l'indice de la cible ou -1.
 */
export function pickTarget( px, py, pz, fx, fy, fz, pts, n, cosMin ) {

	let best = - 1, bestCos = cosMin;
	for ( let i = 0; i < n; i ++ ) {

		const dx = pts[ i * 4 ] - px, dy = pts[ i * 4 + 1 ] - py, dz = pts[ i * 4 + 2 ] - pz;
		const d = Math.hypot( dx, dy, dz );
		if ( d < 0.3 || d > pts[ i * 4 + 3 ] ) continue;
		const c = ( dx * fx + dy * fy + dz * fz ) / d;
		if ( c > bestCos ) { bestCos = c; best = i; }

	}

	return best;

}

export function createSightings() {

	return { target: null, time: 0, seen: new Set() };

}

/**
 * Regard sur l'espèce `species` (ou null) pendant dt. Retourne l'espèce quand elle vient d'être
 * observée (une fois par plongée), sinon null. Le regard doit rester sur la même espèce.
 */
export function updateSightings( s, species, dt ) {

	if ( species !== s.target ) { s.target = species; s.time = 0; }
	if ( ! species || s.seen.has( species ) ) return null;
	s.time += dt;
	if ( s.time < HOLD ) return null;
	s.seen.add( species );
	return species;

}

/** Photo ou autre preuve directe : observée tout de suite. Retourne vrai si c'est nouveau. */
export function markSeen( s, species ) {

	if ( ! species || s.seen.has( species ) ) return false;
	s.seen.add( species );
	return true;

}
