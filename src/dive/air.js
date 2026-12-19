// Air du bloc (pur JavaScript, testé). Bloc de 12 L gonflé à 200 bar, réserve à 50 bar.
// Consommation : 20 L/min en surface, multipliée par la pression ambiante (bar), par l'effort
// et par le froid. Contrôle : ≈ 45 min à 10 m au repos jusqu'à la réserve.

import { pressureBar } from '../player/buoyancy.js';

export const AIR_DENSITY = 1.2; // kg/m³ d'air à 1 bar (masse d'air rendue par le bloc)

export function createTank( { volume = 12, pressure = 200, reserve = 50 } = {} ) {

	return { volume, start: pressure, pressure, reserve, used: 0 }; // used : litres à 1 bar

}

/**
 * Débit d'air (L/min, ramené à la surface).
 * effort : 0 repos … 1 effort maximal (×2,2) ; cold : 0 … 1 (×1,3) ; scooter : l'effort compte peu.
 */
export function airRate( depth, effort = 0, cold = 0, { base = 20, scooter = false } = {} ) {

	const e = Math.min( 1, Math.max( 0, effort ) ) * ( scooter ? 0.3 : 1 );
	return base * pressureBar( depth ) * ( 1 + 1.2 * e ) * ( 1 + 0.3 * Math.min( 1, Math.max( 0, cold ) ) );

}

/** Consomme dt secondes d'air. Retourne la masse d'air sortie du bloc (kg), pour la flottabilité. */
export function breathe( tank, dt, depth, effort, cold, options ) {

	if ( tank.pressure <= 0 ) return 0;
	const litres = airRate( depth, effort, cold, options ) * dt / 60;
	const bar = Math.min( tank.pressure, litres / tank.volume );
	tank.pressure -= bar;
	tank.used += bar * tank.volume;
	return bar * tank.volume / 1000 * AIR_DENSITY;

}

/** État de l'air pour l'ordinateur : 'ok', 'reserve' (≤ 50 bar), 'empty'. */
export function airStatus( tank ) {

	return tank.pressure <= 0 ? 'empty' : tank.pressure <= tank.reserve ? 'reserve' : 'ok';

}

/** Minutes restantes avant la réserve au rythme actuel (estimation de l'ordinateur). */
export function minutesToReserve( tank, depth, effort, cold, options ) {

	const litres = Math.max( 0, tank.pressure - tank.reserve ) * tank.volume;
	return litres / airRate( depth, effort, cold, options );

}
