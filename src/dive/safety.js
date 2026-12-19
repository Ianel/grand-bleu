// Sécurité de la plongée (pur JavaScript, testé) : profondeur maximale (40 m), vitesse de
// remontée (alerte au-delà de 9 m/min), palier de sécurité de 3 min à 5 m (entre 3 et 6 m),
// demandé dès qu'on est descendu sous 10 m. Les événements sont gardés pour le bilan.

export const MAX_DEPTH = 40;
export const MAX_ASCENT = 9;        // m/min
export const STOP_DEPTH = [ 3, 6 ]; // m
export const STOP_TIME = 180;       // s
export const STOP_TRIGGER = 10;     // m

export function createSafety() {

	return {
		depth: 0, maxDepth: 0,
		rate: 0,              // vitesse verticale lissée (m/min, positive en remontée)
		fastAscent: false, tooDeep: false,
		stop: 'none',         // none → required → running → done ; missed si l'on fait surface avant
		stopTime: 0,
		events: { fastAscents: 0, tooDeep: 0, stopMissed: false, stopDone: false }
	};

}

export function updateSafety( s, depth, dt ) {

	if ( dt <= 0 ) return s;
	const raw = ( s.depth - depth ) / dt * 60;
	s.rate += ( raw - s.rate ) * Math.min( 1, dt / 4 ); // lissé sur ≈ 4 s
	s.depth = depth;
	s.maxDepth = Math.max( s.maxDepth, depth );

	const fast = s.rate > MAX_ASCENT && depth > 0.5;
	if ( fast && ! s.fastAscent ) s.events.fastAscents ++;
	s.fastAscent = fast;
	const deep = depth > MAX_DEPTH;
	if ( deep && ! s.tooDeep ) s.events.tooDeep ++;
	s.tooDeep = deep;

	if ( s.stop === 'none' && depth > STOP_TRIGGER ) s.stop = 'required';
	const inStop = depth >= STOP_DEPTH[ 0 ] && depth <= STOP_DEPTH[ 1 ];
	if ( s.stop === 'required' && inStop ) s.stop = 'running';
	if ( s.stop === 'running' ) {

		if ( inStop ) s.stopTime += dt;
		else if ( depth > STOP_DEPTH[ 1 ] + 1 ) s.stop = 'required'; // redescendu : le palier reprendra (temps gardé)
		if ( s.stopTime >= STOP_TIME ) { s.stop = 'done'; s.events.stopDone = true; }

	}

	if ( ( s.stop === 'required' || s.stop === 'running' ) && depth < 0.5 ) { s.stop = 'missed'; s.events.stopMissed = true; }
	return s;

}
