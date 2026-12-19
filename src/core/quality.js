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

/**
 * Échelle de rendu dynamique : vise 60 img/s (16,7 ms), descend jusqu'à 0,5 si nécessaire.
 * À 60 Hz, l'image est plafonnée par l'écran : on ne voit pas la marge restante. On remonte donc
 * à l'essai ; si l'essai échoue (des images manquent le rafraîchissement : plus de 17,5 ms en moyenne), on attend de plus en plus
 * longtemps avant de retenter la même échelle (pas d'oscillation visible).
 */
export class DynamicScale {

	constructor( engine, { enabled = true } = {} ) {

		this.engine = engine;
		this.enabled = enabled;
		this.slow = 0;
		this.fast = 0;
		this.cooldown = 2;
		this.failed = 2;    // échelle dont la dernière montée a échoué (2 = aucune)
		this.patience = 8;  // s de 60 img/s exigées avant de retenter cette échelle

	}

	update( dt, smoothedMs ) {

		if ( ! this.enabled || this.engine.renderer.xr.isPresenting || dt === 0 ) return;
		this.cooldown -= dt;
		if ( this.cooldown > 0 ) return;
		if ( smoothedMs > 17.5 ) { this.slow += dt; this.fast = 0; } else if ( smoothedMs < 17 ) { this.fast += dt; this.slow = 0; } else { this.slow = 0; this.fast = 0; }
		const s = this.engine.renderScale;
		if ( this.slow > 0.6 && s > 0.5 ) {

			// Très lent : grand pas ; sinon petit pas. Mémoriser l'échelle qui n'a pas tenu.
			if ( this.lastUp && s >= this.lastUp - 1e-6 ) { this.failed = s; this.patience = Math.min( 60, this.patience * 2 ); }
			this.engine.setRenderScale( s - ( smoothedMs > 24 ? 0.1 : 0.05 ) );
			this.lastUp = 0; this.slow = 0; this.cooldown = 1;

		} else if ( s < 1 && this.fast > ( s + 0.05 >= this.failed - 1e-6 ? this.patience : 3 ) ) {

			this.engine.setRenderScale( s + 0.05 );
			this.lastUp = this.engine.renderScale; this.fast = 0; this.cooldown = 1.5;

		}

	}

}
