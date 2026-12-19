// Froid (pur JavaScript, testé). Indice de refroidissement de 0 (bien) à 1 (froid) : l'eau prend
// la chaleur du corps d'autant plus vite qu'elle est froide et que la protection est faible.
// Avec combinaison 5 mm à 26 °C : à peine frais après une heure ; sans : frais en 30-40 min.
// Le froid augmente la consommation d'air (air.js) ; à la surface, au soleil, on se réchauffe.

export function createThermal() {

	return { cold: 0 };

}

/** Vitesse de refroidissement (par minute) dans une eau à `water` °C. */
export function coolingRate( water, wetsuit ) {

	const gap = Math.max( 0, 33 - water );          // écart avec la peau (°C)
	return gap * ( wetsuit ? 0.0006 : 0.0024 );

}

export function updateThermal( t, dt, water, wetsuit, depth ) {

	const perMin = depth < 0.5 ? - 0.02 : coolingRate( water, wetsuit );
	t.cold = Math.min( 1, Math.max( 0, t.cold + perMin * dt / 60 ) );
	return t;

}
