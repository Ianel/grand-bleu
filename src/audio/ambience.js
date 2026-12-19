// Ambiance non localisée : grondement de la houle, étouffé sous l'eau (passe-bas du moteur audio).
// Le crépitement du récif et les sources localisées sont dans spatial.js.

export function createAmbience( audio ) {

	const ctx = audio.ctx;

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

	return {
		/** depth : la houle domine près de la surface. */
		update( depth ) {

			swellGain.gain.setTargetAtTime( 0.08 + 0.3 * Math.exp( - depth / 6 ), ctx.currentTime, 0.5 );

		}
	};

}
