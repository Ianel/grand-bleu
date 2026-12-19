// Réglages du joueur (JS pur, testé) : valeurs par défaut, lecture, nettoyage, enregistrement.
// Stockés dans localStorage (clé grandbleu.settings). Une valeur invalide ou absente reprend
// sa valeur par défaut : un vieux fichier de réglages ne casse jamais le jeu.

import { DEFAULT_BINDINGS } from './input.js';

export const SETTINGS_KEY = 'grandbleu.settings';

export const QUALITY_CHOICES = [ 'auto', 'low', 'medium', 'high' ];
export const TEXT_SIZES = [ 1, 1.15, 1.3 ];

/** Actions modifiables (ordre d'affichage) et leur libellé. */
export const ACTIONS = [
	[ 'forward', 'Avancer' ], [ 'back', 'Reculer' ], [ 'left', 'Gauche' ], [ 'right', 'Droite' ],
	[ 'ascend', 'Monter' ], [ 'descend', 'Descendre' ], [ 'sprint', 'Nager vite' ],
	[ 'purge', 'Purger le gilet' ], [ 'inflate', 'Gonfler le gilet' ], [ 'lamp', 'Lampe' ],
	[ 'scooter', 'Scooter' ], [ 'computer', 'Ordinateur en gros plan' ], [ 'logbook', 'Carnet' ], [ 'map', 'Carte' ]
];

/** Réglages par défaut ; reduceMotion suit la préférence du système si on la fournit. */
export function defaultSettings( { reduceMotion = false } = {} ) {

	return {
		quality: 'auto',
		sensitivity: 1,      // multiplie la sensibilité de base (souris, manette)
		invertY: false,
		fov: 72,             // champ de vision vertical (degrés), écran seulement
		volume: { master: 0.8, ambience: 1, breathing: 1 },
		reduceMotion,        // houle atténuée, mise à l'eau sans bascule
		textSize: 1,
		vrTurn: 'snap',      // 'snap' (paliers de 30°) ou 'smooth'
		vrVignette: 0.5,     // resserrement du champ pendant les déplacements en VR (0 : jamais)
		vrSwim: 'both',      // 'both' : gestes des bras et sticks ; 'sticks' : sticks seulement
		vrResolution: 0.8,   // échelle de l'image VR par œil (prise en compte à l'entrée en VR)
		vrFps: false,        // compteur d'images dans le casque
		bindings: {}         // action → [codes] ; absent = touches par défaut
	};

}

const clamp = ( v, a, b, d ) => ( typeof v === 'number' && Number.isFinite( v ) ? Math.min( b, Math.max( a, v ) ) : d );

/** Nettoie un objet lu (n'importe quoi) en réglages valides. */
export function sanitizeSettings( raw, defaults = defaultSettings() ) {

	const r = raw && typeof raw === 'object' ? raw : {};
	const v = r.volume && typeof r.volume === 'object' ? r.volume : {};
	const bindings = {};
	if ( r.bindings && typeof r.bindings === 'object' ) {

		for ( const [ action ] of ACTIONS ) {

			const codes = r.bindings[ action ];
			if ( Array.isArray( codes ) && codes.length && codes.every( ( c ) => typeof c === 'string' && c.length < 40 ) ) bindings[ action ] = codes.slice( 0, 3 );

		}

	}

	return {
		quality: QUALITY_CHOICES.includes( r.quality ) ? r.quality : defaults.quality,
		sensitivity: clamp( r.sensitivity, 0.25, 3, defaults.sensitivity ),
		invertY: typeof r.invertY === 'boolean' ? r.invertY : defaults.invertY,
		fov: Math.round( clamp( r.fov, 55, 95, defaults.fov ) ),
		volume: {
			master: clamp( v.master, 0, 1, defaults.volume.master ),
			ambience: clamp( v.ambience, 0, 1, defaults.volume.ambience ),
			breathing: clamp( v.breathing, 0, 1, defaults.volume.breathing )
		},
		reduceMotion: typeof r.reduceMotion === 'boolean' ? r.reduceMotion : defaults.reduceMotion,
		textSize: TEXT_SIZES.includes( r.textSize ) ? r.textSize : defaults.textSize,
		vrTurn: r.vrTurn === 'smooth' || r.vrTurn === 'snap' ? r.vrTurn : defaults.vrTurn,
		vrVignette: clamp( r.vrVignette, 0, 1, defaults.vrVignette ),
		vrSwim: r.vrSwim === 'both' || r.vrSwim === 'sticks' ? r.vrSwim : defaults.vrSwim,
		vrResolution: clamp( r.vrResolution, 0.6, 1, defaults.vrResolution ),
		vrFps: typeof r.vrFps === 'boolean' ? r.vrFps : defaults.vrFps,
		bindings
	};

}

/** Touches effectives : les touches par défaut, remplacées action par action. */
export function effectiveBindings( settings ) {

	const out = {};
	for ( const [ action, codes ] of Object.entries( DEFAULT_BINDINGS ) ) out[ action ] = settings.bindings[ action ] || codes;
	return out;

}

/**
 * Affecte une touche à une action : elle remplace la touche principale (les secondaires, comme
 * les flèches, restent) et elle est retirée des autres actions (une touche ne déclenche jamais
 * deux actions). Renvoie de nouvelles affectations.
 */
export function bindKey( settings, action, code ) {

	const all = effectiveBindings( settings );
	const next = {};
	for ( const [ a, codes ] of Object.entries( all ) ) {

		const kept = codes.filter( ( c ) => c !== code );
		if ( a === action ) next[ a ] = [ code, ...kept.slice( 1 ) ];
		else if ( kept.length !== codes.length ) next[ a ] = kept.length ? kept : [];
		else if ( settings.bindings[ a ] ) next[ a ] = settings.bindings[ a ];

	}

	return next;

}

/**
 * Nom lisible d'une touche (event.code), en français. layout : disposition du clavier
 * (Map code → caractère, navigator.keyboard.getLayoutMap) pour afficher Z et non W en AZERTY.
 */
export function keyLabel( code, layout = null ) {

	if ( ! code ) return '—';
	if ( code.startsWith( 'key:' ) ) return code.slice( 4 ).toUpperCase();
	const ch = layout && layout.get( code );
	if ( ch && ch.trim() && ( code.startsWith( 'Key' ) || code.startsWith( 'Digit' ) ) ) return ch.toUpperCase();
	if ( code.startsWith( 'Key' ) ) return code.slice( 3 );
	if ( code.startsWith( 'Digit' ) ) return code.slice( 5 );
	const names = {
		ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Space: 'Espace', Tab: 'Tab',
		ShiftLeft: 'Maj gauche', ShiftRight: 'Maj droite', ControlLeft: 'Ctrl gauche', ControlRight: 'Ctrl droite',
		AltLeft: 'Alt', AltRight: 'Alt Gr', Enter: 'Entrée', Backspace: 'Retour arrière'
	};
	return names[ code ] || code;

}

export function loadSettings( storage, defaults ) {

	try {

		return sanitizeSettings( JSON.parse( storage.getItem( SETTINGS_KEY ) ), defaults );

	} catch {

		return sanitizeSettings( null, defaults );

	}

}

export function saveSettings( storage, settings ) {

	try {

		storage.setItem( SETTINGS_KEY, JSON.stringify( settings ) );

	} catch { /* stockage plein ou interdit : réglages pour cette session seulement */ }

}
