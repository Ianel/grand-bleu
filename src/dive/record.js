// Fiche d'une plongée (pur JavaScript, testé) : ce qui alimente le bilan et le carnet.

export function createRecord( { world, worldName, mode, wetsuit, time, start = Date.now(), airStart = 200 } ) {

	return {
		world, worldName, mode, wetsuit, time, start,
		duration: 0,             // s passées sous l'eau
		maxDepth: 0, depthSum: 0, // profondeur moyenne = depthSum / duration
		distance: 0,             // m nagés
		airStart, airEnd: airStart,
		species: [],             // identifiants d'espèces observées pendant cette plongée
		pois: [],                // lieux visités
		photos: 0,
		coral: 0,                // colonies de corail abîmées par contact
		safety: null,            // copie des événements de sécurité
		end: null                // 'boat' (remonté à bord), 'air' (panne d'air), 'quit'
	};

}

let lastX = 0, lastY = 0, lastZ = 0, primed = false;

/** À appeler à chaque image pendant la plongée. */
export function trackRecord( r, dt, x, y, z ) {

	const depth = Math.max( 0, - y );
	if ( depth > 0.3 ) { r.duration += dt; r.depthSum += depth * dt; }
	r.maxDepth = Math.max( r.maxDepth, depth );
	if ( primed ) {

		const d = Math.hypot( x - lastX, y - lastY, z - lastZ );
		if ( d < 5 ) r.distance += d; // un saut (mise à l'eau, retour au bateau) ne compte pas

	}

	lastX = x; lastY = y; lastZ = z; primed = true;
	return r;

}

export function resetTracking() {

	primed = false;

}

export function averageDepth( r ) {

	return r.duration > 0 ? r.depthSum / r.duration : 0;

}

export function addOnce( list, id ) {

	if ( list.includes( id ) ) return false;
	list.push( id );
	return true;

}

/** Durée lisible « 42 min 05 s ». */
export function formatDuration( s ) {

	const m = Math.floor( s / 60 ), r = Math.floor( s % 60 );
	return `${m} min ${String( r ).padStart( 2, '0' )} s`;

}
