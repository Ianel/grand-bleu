// Paramètres d'URL (débogage et captures reproductibles).

function numbers( str, n ) {

	if ( ! str ) return null;
	const v = str.split( ',' ).map( Number );
	return v.length === n && v.every( Number.isFinite ) ? v : null;

}

export function readParams( search = location.search ) {

	const q = new URLSearchParams( search );
	return {
		debug: q.get( 'debug' ) === '1',
		world: q.get( 'world' ) || null,              // sinon : dernier monde choisi (écrans)
		pos: numbers( q.get( 'pos' ), 3 ),
		look: numbers( q.get( 'look' ), 2 ),            // lacet, tangage en degrés
		quality: [ 'low', 'medium', 'high' ].includes( q.get( 'quality' ) ) ? q.get( 'quality' ) : null,
		backend: q.get( 'backend' ) === 'webgl' ? 'webgl' : 'auto',
		time: [ 'day', 'dusk', 'night' ].includes( q.get( 'time' ) ) ? q.get( 'time' ) : 'day',
		freeze: q.get( 'freeze' ) === '1',
		lamp: q.get( 'lamp' ) === '1',
		autostart: q.get( 'autostart' ) === '1',
		assist: q.get( 'assist' ) !== '0',              // flottabilité assistée (désactivable)
		xr: q.get( 'xr' ) === 'webgl' ? 'webgl' : 'auto', // backend forcé pour la VR
		mode: q.get( 'mode' ) === 'realistic' ? 'realistic' : null,  // avec autostart
		suit: q.get( 'suit' ) === '0' ? false : null                  // avec autostart : sans combinaison
	};

}
