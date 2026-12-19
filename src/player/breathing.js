// Cycle respiratoire (pur JavaScript, testable).
// Phases : inspiration → pause → expiration (bulles) → pause.

export const BREATH_PHASES = [ 'inhale', 'holdIn', 'exhale', 'holdOut' ];

export function createBreathing() {

	return {
		phase: 0,        // index dans BREATH_PHASES
		t: 0,            // temps écoulé dans la phase (s)
		lung: - 1,       // -1 expiré … +1 inspiré
		effort: 0,       // 0 repos … 1 effort maximal
		onPhase: null    // rappel (nomDePhase, durée) au début de chaque phase
	};

}

/** Durées des phases (s) selon l'effort : on respire plus vite en nageant vite. */
export function phaseDuration( phase, effort ) {

	const k = 1 - 0.4 * Math.min( 1, Math.max( 0, effort ) );
	switch ( phase ) {

		case 0: return 2.2 * k;
		case 1: return 0.6 * k;
		case 2: return 2.8 * k;
		default: return 1.4 * k;

	}

}

export function updateBreathing( b, dt ) {

	b.t += dt;
	let d = phaseDuration( b.phase, b.effort );
	while ( b.t >= d ) {

		b.t -= d;
		b.phase = ( b.phase + 1 ) % 4;
		d = phaseDuration( b.phase, b.effort );
		if ( b.onPhase ) b.onPhase( BREATH_PHASES[ b.phase ], d );

	}

	const u = b.t / d;
	const ease = 0.5 - 0.5 * Math.cos( Math.PI * u );
	if ( b.phase === 0 ) b.lung = - 1 + 2 * ease;
	else if ( b.phase === 1 ) b.lung = 1;
	else if ( b.phase === 2 ) b.lung = 1 - 2 * ease;
	else b.lung = - 1;
	return b;

}
