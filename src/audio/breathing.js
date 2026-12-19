// Respiration au détendeur, synchronisée avec le cycle respiratoire (et donc les bulles) :
// inspiration = sifflement du détendeur ; expiration = grondement des bulles.

export function createBreathingSound( audio ) {

	const ctx = audio.ctx;

	// Inspiration : bruit filtré passe-bande (sifflement), enveloppe douce.
	const inhaleSrc = audio.noiseSource();
	const inhaleBp = ctx.createBiquadFilter();
	inhaleBp.type = 'bandpass'; inhaleBp.frequency.value = 2600; inhaleBp.Q.value = 0.9;
	const inhaleHp = ctx.createBiquadFilter();
	inhaleHp.type = 'highpass'; inhaleHp.frequency.value = 900;
	const inhaleGain = ctx.createGain();
	inhaleGain.gain.value = 0;
	inhaleSrc.connect( inhaleBp ).connect( inhaleHp ).connect( inhaleGain ).connect( audio.master );
	inhaleSrc.start();

	// Expiration : bruit grave modulé (bulles) + clapotis.
	const exhaleSrc = audio.noiseSource();
	const exhaleLp = ctx.createBiquadFilter();
	exhaleLp.type = 'lowpass'; exhaleLp.frequency.value = 520; exhaleLp.Q.value = 3;
	const exhaleGain = ctx.createGain();
	exhaleGain.gain.value = 0;
	const trem = ctx.createGain();
	trem.gain.value = 0.5;
	const lfo = ctx.createOscillator();
	lfo.type = 'square'; lfo.frequency.value = 13;
	const lfoDepth = ctx.createGain();
	lfoDepth.gain.value = 0.5;
	lfo.connect( lfoDepth ).connect( trem.gain );
	exhaleSrc.connect( exhaleLp ).connect( trem ).connect( exhaleGain ).connect( audio.master );
	exhaleSrc.start(); lfo.start();

	function bubblePop( t ) {

		// Petite bulle : sinusoïde brève qui monte en fréquence (résonance de Minnaert).
		const o = ctx.createOscillator();
		const g = ctx.createGain();
		const f = 300 + Math.random() * 700;
		o.frequency.setValueAtTime( f, t );
		o.frequency.exponentialRampToValueAtTime( f * 1.8, t + 0.06 );
		g.gain.setValueAtTime( 0, t );
		g.gain.linearRampToValueAtTime( 0.05, t + 0.005 );
		g.gain.exponentialRampToValueAtTime( 0.0005, t + 0.08 );
		o.connect( g ).connect( audio.master );
		o.start( t ); o.stop( t + 0.1 );

	}

	return {
		onPhase( phase, duration ) {

			const t = ctx.currentTime;
			if ( phase === 'inhale' ) {

				inhaleGain.gain.cancelScheduledValues( t );
				inhaleGain.gain.setValueAtTime( 0, t );
				inhaleGain.gain.linearRampToValueAtTime( 0.16, t + duration * 0.25 );
				inhaleGain.gain.linearRampToValueAtTime( 0.1, t + duration * 0.8 );
				inhaleGain.gain.linearRampToValueAtTime( 0, t + duration );

			} else if ( phase === 'exhale' ) {

				exhaleGain.gain.cancelScheduledValues( t );
				exhaleGain.gain.setValueAtTime( 0, t );
				exhaleGain.gain.linearRampToValueAtTime( 0.55, t + 0.15 );
				exhaleGain.gain.linearRampToValueAtTime( 0.35, t + duration * 0.7 );
				exhaleGain.gain.linearRampToValueAtTime( 0, t + duration );
				lfo.frequency.setValueAtTime( 10 + Math.random() * 6, t );
				const pops = 6 + Math.floor( Math.random() * 6 );
				for ( let i = 0; i < pops; i ++ ) bubblePop( t + 0.1 + Math.random() * duration * 0.9 );

			}

		}
	};

}
