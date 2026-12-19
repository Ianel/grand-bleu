// Ambiance du récif : crépitement des crevettes pistolets, grondement de la houle.
// Les sons sont étouffés sous l'eau (passe-bas du moteur audio pour la houle).

export function createAmbience( audio ) {

	const ctx = audio.ctx;

	// Crépitement : clics très brefs, aléatoires, panoramique aléatoire.
	const crackleBus = ctx.createGain();
	crackleBus.gain.value = 0.35;
	const hp = ctx.createBiquadFilter();
	hp.type = 'highpass'; hp.frequency.value = 2500;
	crackleBus.connect( hp ).connect( audio.master );

	// Houle : bruit grave à modulation lente.
	const swell = audio.noiseSource();
	const lp = ctx.createBiquadFilter();
	lp.type = 'lowpass'; lp.frequency.value = 180;
	const swellGain = ctx.createGain();
	swellGain.gain.value = 0.25;
	const lfo = ctx.createOscillator();
	lfo.frequency.value = 1 / 8.5;
	const lfoAmt = ctx.createGain();
	lfoAmt.gain.value = 0.15;
	lfo.connect( lfoAmt ).connect( swellGain.gain );
	swell.connect( lp ).connect( swellGain ).connect( audio.external );
	swell.start(); lfo.start();

	let next = 0;
	let density = 1;

	function click( t ) {

		const src = ctx.createBufferSource();
		src.buffer = audio.noise;
		const g = ctx.createGain();
		const pan = ctx.createStereoPanner();
		pan.pan.value = Math.random() * 2 - 1;
		const a = 0.02 + Math.random() * Math.random() * 0.25;
		g.gain.setValueAtTime( a, t );
		g.gain.exponentialRampToValueAtTime( 0.0001, t + 0.004 + Math.random() * 0.006 );
		src.connect( g ).connect( pan ).connect( crackleBus );
		src.start( t, Math.random() * 1.9, 0.015 );

	}

	return {
		/** depth : le crépitement est plus fort près du récif ; surface : la houle domine. */
		update( depth, nearReef = 1 ) {

			const t = ctx.currentTime;
			density = 25 * nearReef;
			swellGain.gain.setTargetAtTime( 0.08 + 0.3 * Math.exp( - depth / 6 ), t, 0.5 );
			if ( next < t ) next = t;
			// Programmation des clics sur les 150 prochaines ms (processus de Poisson).
			while ( next < t + 0.15 ) {

				next += - Math.log( 1 - Math.random() ) / Math.max( 1, density );
				click( next );

			}

		}
	};

}
