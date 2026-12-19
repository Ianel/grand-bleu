// Sons spatialisés (PannerNode HRTF, auditeur = tête du plongeur).
// - Crépitement du récif : quelques émetteurs posés sur le récif autour du plongeur, déplacés
//   quand il s'éloigne ; plus dense sur le corail, presque nul sur le sable ou en pleine eau.
// - Sources du monde (config `sounds`) : point fixe (bateau, déferlantes de la crête) ou
//   attachées à un banc (perroquets qui croquent le corail).
// Tous les sons sont synthétisés une fois au démarrage dans des tampons joués en boucle :
// aucune création de nœud audio pendant le jeu.

const CRACKLE_EMITTERS = 4;

function makeRng( seed ) {

	let h = seed >>> 0;
	return () => ( ( h = ( Math.imul( h ^ ( h >>> 15 ), 2246822519 ) + 0x9e3779b9 ) >>> 0 ) / 4294967296 );

}

/** Tampon mono de `seconds` s rempli par fill(data, sampleRate, rng). */
function synth( ctx, seconds, seed, fill ) {

	const buf = ctx.createBuffer( 1, Math.round( ctx.sampleRate * seconds ), ctx.sampleRate );
	fill( buf.getChannelData( 0 ), ctx.sampleRate, makeRng( seed ) );
	return buf;

}

// Clics des crevettes pistolets : impulsions très brèves, amplitudes très variables.
function crackleFill( d, sr, rng ) {

	let t = 0;
	while ( true ) {

		t += - Math.log( 1 - rng() ) / 40;
		const start = Math.floor( t * sr );
		if ( start >= d.length - 400 ) break;
		const a = 0.05 + rng() * rng() * 0.9, len = 40 + Math.floor( rng() * 200 );
		for ( let i = 0; i < len; i ++ ) d[ start + i ] += ( rng() * 2 - 1 ) * a * Math.exp( - i / ( len * 0.2 ) );

	}

}

// Perroquet qui croque le corail : salves de 2 à 5 craquements graves, espacées de 1 à 3 s.
function crunchFill( d, sr, rng ) {

	let t = 0.3;
	let lp = 0;
	while ( t < d.length / sr - 1 ) {

		const n = 2 + Math.floor( rng() * 4 );
		for ( let k = 0; k < n; k ++ ) {

			const start = Math.floor( ( t + k * ( 0.09 + rng() * 0.05 ) ) * sr );
			const len = Math.floor( sr * ( 0.03 + rng() * 0.03 ) );
			for ( let i = 0; i < len && start + i < d.length; i ++ ) {

				lp += ( ( rng() * 2 - 1 ) - lp ) * 0.25; // bruit adouci : craquement sourd
				d[ start + i ] += lp * 1.6 * Math.exp( - i / ( len * 0.3 ) );

			}

		}

		t += 1 + rng() * 2;

	}

}

// Coque du bateau : clapotis contre la coque et grincement lent du mouillage.
function hullFill( d, sr, rng ) {

	let lp = 0;
	for ( let i = 0; i < d.length; i ++ ) {

		const t = i / sr;
		lp += ( ( rng() * 2 - 1 ) - lp ) * 0.02;
		const slap = Math.pow( Math.max( 0, Math.sin( t * 2 * Math.PI / 2.1 ) ), 12 );
		const creak = Math.sin( t * 2 * Math.PI * ( 95 + 8 * Math.sin( t * 0.7 ) ) ) * Math.pow( Math.max( 0, Math.sin( t * 2 * Math.PI / 6 + 1 ) ), 30 ) * 0.15;
		d[ i ] = lp * ( 0.6 + 3 * slap ) + creak;

	}

}

// Déferlantes sur la crête : grondement à vagues lentes.
function surfFill( d, sr, rng ) {

	let lp = 0, lp2 = 0;
	for ( let i = 0; i < d.length; i ++ ) {

		const t = i / sr;
		lp += ( ( rng() * 2 - 1 ) - lp ) * 0.05;
		lp2 += ( lp - lp2 ) * 0.05;
		const wave = 0.35 + 0.65 * Math.pow( 0.5 + 0.5 * Math.sin( t * 2 * Math.PI / 7 ), 3 );
		d[ i ] = lp2 * 6 * wave;

	}

}

// Chant de baleine à bosse, lointain : phrases de 3 à 6 notes (gémissements glissés, harmoniques
// douces, léger vibrato), séparées de silences. Le chant réel se répète aussi, par thèmes.
function whaleFill( d, sr, rng ) {

	let t = 1;
	const end = d.length / sr - 2;
	while ( t < end ) {

		const notes = 3 + Math.floor( rng() * 4 );
		for ( let n = 0; n < notes && t < end; n ++ ) {

			const T = 1.2 + rng() * 2.6;
			const f0 = 90 + rng() * 300, f1 = f0 * ( 0.6 + rng() * 1.2 );
			const start = Math.floor( t * sr ), len = Math.floor( T * sr );
			let ph = 0;
			for ( let i = 0; i < len && start + i < d.length; i ++ ) {

				const u = i / len;
				const f = f0 + ( f1 - f0 ) * u * u * ( 3 - 2 * u ) + Math.sin( i / sr * 2 * Math.PI * 5 ) * f0 * 0.01;
				ph += 2 * Math.PI * f / sr;
				const env = Math.pow( Math.sin( Math.PI * u ), 0.7 );
				d[ start + i ] += env * 0.35 * ( Math.sin( ph ) + 0.35 * Math.sin( 2 * ph ) + 0.12 * Math.sin( 3 * ph ) );

			}

			t += T + 0.3 + rng() * 1.2;

		}

		t += 3 + rng() * 6;

	}

}

const FILLS = { crunch: [ crunchFill, 9 ], boat: [ hullFill, 12.6 ], surf: [ surfFill, 14 ], whale: [ whaleFill, 48 ] };
const RANGE = { crunch: [ 2, 25 ], boat: [ 4, 70 ], surf: [ 20, 250 ], whale: [ 300, 3000 ] };

export function createSpatialSound( audio, { sounds = [], seed = 1, height, sandiness, followers = {} } ) {

	const ctx = audio.ctx;
	const L = ctx.listener;

	function panner( range ) {

		return new PannerNode( ctx, {
			panningModel: 'HRTF', distanceModel: 'inverse',
			refDistance: range[ 0 ], maxDistance: range[ 1 ], rolloffFactor: 1.2
		} );

	}

	function setPos( p, x, y, z ) {

		const t = ctx.currentTime;
		p.positionX.setTargetAtTime( x, t, 0.05 );
		p.positionY.setTargetAtTime( y, t, 0.05 );
		p.positionZ.setTargetAtTime( z, t, 0.05 );

	}

	// Bus « sous l'eau » : les sons du récif ne s'entendent que la tête immergée.
	const underBus = ctx.createGain();
	underBus.connect( audio.ambient );

	// Crépitement : un tampon, plusieurs lectures décalées.
	const crackleBuf = synth( ctx, 5, seed, crackleFill );
	const hp = ctx.createBiquadFilter();
	hp.type = 'highpass'; hp.frequency.value = 2200;
	hp.connect( underBus );
	const emitters = [];
	for ( let i = 0; i < CRACKLE_EMITTERS; i ++ ) {

		const src = ctx.createBufferSource();
		src.buffer = crackleBuf; src.loop = true;
		src.playbackRate.value = 0.85 + 0.1 * i;
		const g = ctx.createGain(); g.gain.value = 0;
		const p = panner( [ 3, 40 ] );
		src.connect( g ).connect( p ).connect( hp );
		src.start( 0, i * 1.17 );
		emitters.push( { gain: g, panner: p, x: 0, z: 0, life: 0 } );

	}

	// Sources du monde.
	const sources = sounds.map( ( s, k ) => {

		const [ fill, seconds ] = FILLS[ s.type ];
		const src = ctx.createBufferSource();
		src.buffer = synth( ctx, seconds, seed + 31 * ( k + 1 ), fill );
		src.loop = true;
		const g = ctx.createGain(); g.gain.value = s.gain ?? 1;
		const p = panner( RANGE[ s.type ] );
		if ( s.type === 'surf' || s.type === 'boat' ) {

			// Sons de surface : graves, étouffés par l'eau (passe-bas du moteur audio).
			const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = s.type === 'surf' ? 900 : 1600;
			src.connect( lp ).connect( g ).connect( p ).connect( audio.external );

		} else src.connect( g ).connect( p ).connect( underBus );
		src.start( 0, ( k * 2.3 ) % seconds );
		if ( s.x !== undefined ) setPos( p, s.x, s.y ?? 0, s.z );
		return { cfg: s, panner: p, follow: s.follow ? followers[ s.follow ] : null };

	} );

	const rng = makeRng( seed ^ 0x5eed );
	const out = { x: 0, y: 0, z: 0 };

	function placeEmitter( e, cx, cz ) {

		// Point du récif à 4-16 m ; volume selon le corail sous ce point.
		const a = rng() * Math.PI * 2, r = 4 + rng() * 12;
		e.x = cx + Math.cos( a ) * r; e.z = cz + Math.sin( a ) * r;
		const y = height( e.x, e.z );
		const reef = ( 1 - sandiness( e.x, e.z ) ) * ( y > - 45 ? 1 : 0.2 );
		setPos( e.panner, e.x, y + 0.3, e.z );
		e.gain.gain.setTargetAtTime( reef * ( 0.5 + rng() * 0.5 ), ctx.currentTime, 1.5 );
		e.life = 6 + rng() * 10;

	}

	return {
		/** head : position de la tête ; fwd, up : vecteurs unitaires du regard. */
		update( dt, head, fwd, up, underwater ) {

			const t = ctx.currentTime;
			if ( L.positionX ) {

				L.positionX.setTargetAtTime( head.x, t, 0.02 ); L.positionY.setTargetAtTime( head.y, t, 0.02 ); L.positionZ.setTargetAtTime( head.z, t, 0.02 );
				L.forwardX.setTargetAtTime( fwd.x, t, 0.02 ); L.forwardY.setTargetAtTime( fwd.y, t, 0.02 ); L.forwardZ.setTargetAtTime( fwd.z, t, 0.02 );
				L.upX.setTargetAtTime( up.x, t, 0.02 ); L.upY.setTargetAtTime( up.y, t, 0.02 ); L.upZ.setTargetAtTime( up.z, t, 0.02 );

			} else {

				L.setPosition( head.x, head.y, head.z );
				L.setOrientation( fwd.x, fwd.y, fwd.z, up.x, up.y, up.z );

			}

			underBus.gain.setTargetAtTime( underwater ? 1 : 0.04, t, 0.15 );
			for ( let i = 0; i < emitters.length; i ++ ) {

				const e = emitters[ i ];
				e.life -= dt;
				if ( e.life <= 0 || Math.hypot( e.x - head.x, e.z - head.z ) > 22 ) placeEmitter( e, head.x, head.z );

			}

			for ( let i = 0; i < sources.length; i ++ ) {

				const s = sources[ i ];
				if ( s.follow && s.follow( out ) ) setPos( s.panner, out.x, out.y, out.z );

			}

		}
	};

}
