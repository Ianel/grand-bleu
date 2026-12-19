// Moteur audio (Web Audio). Créé au premier geste de l'utilisateur.
// Phase 1 : tous les sons sont synthétisés (aucun fichier).

export class AudioEngine {

	constructor() {

		this.ctx = null;
		this.master = null;
		this.noise = null;
		this.muffle = null;   // filtre « sous l'eau » pour les sons extérieurs
		this.external = null;
		this.ambient = null;  // houle, récif, bateau, baleines (volume « Ambiance »)
		this.breath = null;   // détendeur (volume « Respiration »)
		this.volumes = { master: 0.8, ambience: 1, breathing: 1 };

	}

	/** À appeler dans un gestionnaire de clic. */
	async start() {

		if ( this.ctx ) {

			if ( this.ctx.state !== 'running' ) await this.ctx.resume();
			return;

		}

		const ctx = new AudioContext();
		this.ctx = ctx;
		this.master = ctx.createGain();
		this.master.connect( ctx.destination );
		this.ambient = ctx.createGain();
		this.ambient.connect( this.master );
		this.breath = ctx.createGain();
		this.breath.connect( this.master );
		this.setVolumes( this.volumes );

		this.muffle = ctx.createBiquadFilter();
		this.muffle.type = 'lowpass';
		this.muffle.frequency.value = 1400;
		this.external = ctx.createGain();
		this.external.connect( this.muffle ).connect( this.ambient );

		// Bruit blanc partagé (2 s, en boucle).
		const len = ctx.sampleRate * 2;
		const buf = ctx.createBuffer( 1, len, ctx.sampleRate );
		const d = buf.getChannelData( 0 );
		let seed = 12345;
		for ( let i = 0; i < len; i ++ ) {

			seed = ( seed * 1103515245 + 12345 ) & 0x7fffffff;
			d[ i ] = seed / 0x3fffffff - 1;

		}

		this.noise = buf;
		if ( ctx.state !== 'running' ) await ctx.resume();

	}

	noiseSource() {

		const s = this.ctx.createBufferSource();
		s.buffer = this.noise;
		s.loop = true;
		s.loopStart = Math.random() * 1.5;
		return s;

	}

	/** Volumes des réglages (0 à 1) ; gardés si le contexte n'existe pas encore. */
	setVolumes( v ) {

		this.volumes = { ...v };
		if ( ! this.ctx ) return;
		const t = this.ctx.currentTime;
		this.master.gain.setTargetAtTime( v.master, t, 0.03 );
		this.ambient.gain.setTargetAtTime( v.ambience, t, 0.03 );
		this.breath.gain.setTargetAtTime( v.breathing, t, 0.03 );

	}

	/** Sous l'eau : sons extérieurs étouffés ; au-dessus : ouverts. */
	setUnderwater( under ) {

		if ( ! this.ctx ) return;
		const t = this.ctx.currentTime;
		this.muffle.frequency.setTargetAtTime( under ? 1400 : 16000, t, 0.15 );

	}

}
