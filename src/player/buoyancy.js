// Flottabilité : somme réelle des forces (pur JavaScript, testable).
// Convention : force verticale positive = vers le haut, en newtons.

export const SEAWATER_DENSITY = 1025; // kg/m³
export const G = 9.81;

/** Pression ambiante absolue en bar. */
export function pressureBar( depth ) {

	return 1 + Math.max( 0, depth ) / 10;

}

/** Paramètres par défaut d'un plongeur équipé (combinaison 5 mm, bloc acier 12 L). */
export function createDiver( overrides = {} ) {

	return Object.assign( {
		bodyMass: 75,          // kg
		bodyVolume: 0.0742,    // m³ (poumons à capacité résiduelle fonctionnelle)
		gearMass: 18,          // bloc, détendeur, gilet vide (kg)
		gearVolume: 0.0155,    // m³
		lead: 6,               // kg de plomb
		leadDensity: 11340,
		wetsuitGas: 0.006,     // m³ de gaz dans le néoprène en surface (0 = sans combinaison)
		bcdGas: 0.002,         // m³ de gaz dans le gilet, ramené à la surface (1 bar)
		bcdMax: 0.018,         // m³ (volume maximal du gilet)
		tidal: 0.0005,         // m³ (volume courant respiratoire)
		airMass: 2.9           // kg d'air dans le bloc (diminue en consommant)
	}, overrides );

}

/** Volume du gilet à une profondeur donnée (loi de Boyle), plafonné à sa capacité. */
export function bcdVolume( diver, depth ) {

	return Math.min( diver.bcdGas / pressureBar( depth ), diver.bcdMax );

}

/** Volume de gaz du néoprène : comprimé comme un gaz (approximation de Boyle). */
export function wetsuitVolume( diver, depth ) {

	return diver.wetsuitGas / pressureBar( depth );

}

/**
 * Force verticale nette (N).
 * @param {number} lungPhase - de -1 (expiré) à +1 (inspiré)
 * @param {number} submersion - fraction immergée de 0 à 1 (surface)
 */
export function netBuoyancyForce( diver, depth, lungPhase = 0, submersion = 1 ) {

	const leadVolume = diver.lead / diver.leadDensity;
	const volume = diver.bodyVolume + diver.gearVolume + leadVolume +
		wetsuitVolume( diver, depth ) + bcdVolume( diver, depth ) + diver.tidal * 0.5 * lungPhase;
	const mass = diver.bodyMass + diver.gearMass + diver.lead + diver.airMass;
	return SEAWATER_DENSITY * G * volume * submersion - mass * G;

}

/** Masse totale (kg), utile pour l'inertie. */
export function totalMass( diver ) {

	return diver.bodyMass + diver.gearMass + diver.lead + diver.airMass;

}

/** Gaz du gilet (ramené à 1 bar) qui rend la flottabilité nulle à cette profondeur, poumons à mi-volume. */
export function neutralBcdGas( diver, depth ) {

	const saved = diver.bcdGas;
	diver.bcdGas = 0;
	const f0 = netBuoyancyForce( diver, depth, 0, 1 );
	diver.bcdGas = saved;
	const needed = - f0 / ( SEAWATER_DENSITY * G ); // m³ à la profondeur
	return Math.max( 0, needed * pressureBar( depth ) );

}
