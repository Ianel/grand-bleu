// Réglages du joueur appliqués au jeu : lus au démarrage (avant le monde, pour la qualité et la
// taille du texte), puis appliqués à chaud aux systèmes déjà créés (entrées, son, caméra, confort).

import { defaultSettings, loadSettings, saveSettings, effectiveBindings } from '../core/settings.js';
import { createSettingsPanel } from '../ui/settings.js';

const prefersReduced = () => typeof matchMedia === 'function' && matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

/**
 * Lit les réglages, applique ce qui ne dépend de rien (taille du texte), ajoute l'écran Réglages.
 * Renvoie { settings, attach( systèmes ) } ; attach branche l'application à chaud.
 */
export function createPreferences( overlay, params ) {

	const settings = loadSettings( localStorage, defaultSettings( { reduceMotion: prefersReduced() } ) );
	// Qualité forcée dans les réglages (l'URL garde la priorité).
	if ( ! params.quality && settings.quality !== 'auto' ) params.quality = settings.quality;
	let systems = null;

	function apply( s, key = null ) {

		const all = key === null;
		if ( all || key === 'textSize' ) document.documentElement.style.setProperty( '--ui-scale', s.textSize );
		// Mouvements réduits : fondus instantanés, flash de photo adouci (classe sur <html>).
		if ( all || key === 'reduceMotion' ) document.documentElement.classList.toggle( 'reduce-motion', s.reduceMotion );
		if ( ! systems ) return;
		const { input, engine, audio, controller } = systems;
		if ( all || key === 'sensitivity' ) input.lookScale = s.sensitivity;
		if ( all || key === 'invertY' ) input.invertY = s.invertY;
		if ( all || key === 'bindings' ) input.setBindings( effectiveBindings( s ) );
		if ( all || key === 'fov' ) {

			engine.camera.fov = s.fov;
			engine.camera.updateProjectionMatrix();

		}

		if ( all || key === 'volume' || ( key && key.startsWith( 'volume.' ) ) ) audio.setVolumes( s.volume );
		if ( all || key === 'reduceMotion' ) controller.state.comfortScale = comfort();

	}

	/** Houle ressentie : réduite en VR et avec « mouvements réduits ». */
	function comfort() {

		return systems && systems.input.xrActive ? 0.3 : settings.reduceMotion ? 0.3 : 1;

	}

	const panel = createSettingsPanel( overlay, settings, apply );
	apply( settings );

	return {
		settings,
		comfort,
		/** Change un réglage hors de l'écran Réglages (menu VR) : enregistré et appliqué. */
		change( key, value ) {

			settings[ key ] = value;
			saveSettings( localStorage, settings );
			apply( settings, key );
			panel.refresh();

		},
		attach( s ) {

			systems = s;
			apply( settings );
			panel.refresh();

		}
	};

}
