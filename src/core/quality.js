// Niveaux de qualité et échelle de rendu dynamique (0,5 à 1).
// Règle : la qualité Basse réduit densité, distance et détails, jamais la couleur de l'eau.

export const QUALITY = {
	low: { coralDensity: 0.45, particles: 300, shafts: 8, fish: 0.6, chromatic: false, maxPixelRatio: 1 },
	medium: { coralDensity: 0.75, particles: 600, shafts: 14, fish: 1, chromatic: false, maxPixelRatio: 1 },
	high: { coralDensity: 1, particles: 1000, shafts: 20, fish: 1.3, chromatic: true, maxPixelRatio: 1.5 }
};

/**
 * Mesure courte au lancement : durée moyenne d'image sur une scène d'eau simple.
 * Les navigateurs plafonnent à la fréquence de l'écran : on ne peut donc pas distinguer
 * « Haute » de « Moyenne » sur un écran 60 Hz au-delà de ce plafond ; on reste prudent.
 */
export function pickQuality( avgMs ) {

	if ( avgMs < 12 ) return 'high';
	if ( avgMs < 22 ) return 'medium';
	return 'low';

}

/** Échelle de rendu dynamique : vise 60 img/s, descend jusqu'à 0,5 si nécessaire. */
export class DynamicScale {

	constructor( engine, { enabled = true } = {} ) {

		this.engine = engine;
		this.enabled = enabled;
		this.slow = 0;
		this.fast = 0;
		this.cooldown = 2;

	}

	update( dt, smoothedMs ) {

		if ( ! this.enabled || this.engine.renderer.xr.isPresenting || dt === 0 ) return;
		this.cooldown -= dt;
		if ( this.cooldown > 0 ) return;
		if ( smoothedMs > 20 ) { this.slow += dt; this.fast = 0; } else if ( smoothedMs < 17.6 ) { this.fast += dt; this.slow = 0; } else { this.slow = 0; this.fast = 0; }
		const s = this.engine.renderScale;
		if ( this.slow > 1 && s > 0.5 ) { this.engine.setRenderScale( s - 0.1 ); this.slow = 0; this.cooldown = 1.5; }
		if ( this.fast > 4 && s < 1 ) { this.engine.setRenderScale( s + 0.05 ); this.fast = 0; this.cooldown = 2; }

	}

}
