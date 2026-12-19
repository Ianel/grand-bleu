// Écran « Réglages » : qualité, regard, champ de vision, volumes, confort, taille du texte,
// commandes (touches modifiables). Chaque changement est enregistré et appliqué aussitôt par
// le rappel apply(settings) ; seule la qualité attend le prochain chargement.

import { ACTIONS, effectiveBindings, bindKey, keyLabel, defaultSettings, saveSettings } from '../core/settings.js';

const pct = ( v ) => `${Math.round( v * 100 ) } %`;

function radios( name, legend, options ) {

	return `<fieldset class="choice compact" data-setting="${name}"><legend>${legend}</legend>${options.map( ( [ v, t ] ) =>
		`<label class="opt"><input type="radio" name="set-${name}" value="${v}"><span>${t}</span></label>` ).join( '' )}</fieldset>`;

}

function slider( name, label, min, max, step ) {

	return `<label class="slider"><span>${label}</span><input type="range" data-setting="${name}" min="${min}" max="${max}" step="${step}"><output></output></label>`;

}

function check( name, label, hint ) {

	return `<label class="check"><input type="checkbox" data-setting="${name}"><span>${label}<small>${hint}</small></span></label>`;

}

/**
 * Ajoute l'écran au calque des écrans. settings : objet modifié sur place.
 * apply(settings, key) : appliquer un changement (key = réglage modifié).
 */
export function createSettingsPanel( overlay, settings, apply ) {

	const section = document.createElement( 'section' );
	section.className = 'panel wide screen settings';
	section.dataset.screen = 'settings';
	section.hidden = true;
	section.setAttribute( 'aria-labelledby', 'settings-title' );
	section.innerHTML = `
		<h2 id="settings-title">Réglages</h2>
		<div class="settings-grid">
			<div>
				<h3>Affichage</h3>
				${radios( 'quality', 'Qualité (au prochain chargement)', [ [ 'auto', 'Auto' ], [ 'low', 'Basse' ], [ 'medium', 'Moyenne' ], [ 'high', 'Haute' ] ] )}
				${slider( 'fov', 'Champ de vision', 55, 95, 1 )}
				${radios( 'textSize', 'Taille du texte', [ [ '1', 'Normale' ], [ '1.15', 'Grande' ], [ '1.3', 'Très grande' ] ] )}
				<h3>Regard</h3>
				${slider( 'sensitivity', 'Sensibilité', 0.25, 3, 0.05 )}
				${check( 'invertY', 'Inverser l\'axe vertical', 'souris et manette' )}
			</div>
			<div>
				<h3>Son</h3>
				${slider( 'volume.master', 'Volume général', 0, 1, 0.05 )}
				${slider( 'volume.ambience', 'Ambiance (houle, récif, bateau)', 0, 1, 0.05 )}
				${slider( 'volume.breathing', 'Respiration', 0, 1, 0.05 )}
				<h3>Confort</h3>
				${check( 'reduceMotion', 'Mouvements réduits', 'houle atténuée, mise à l\'eau sans bascule' )}
				${radios( 'vrTurn', 'Rotation en VR', [ [ 'snap', 'Par paliers' ], [ 'smooth', 'Continue' ] ] )}
				${slider( 'vrVignette', 'Vignettage en VR (pendant les déplacements)', 0, 1, 0.1 )}
				${radios( 'vrSwim', 'Nage en VR', [ [ 'both', 'Bras et sticks' ], [ 'sticks', 'Sticks seulement' ] ] )}
				${slider( 'vrResolution', 'Résolution en VR (à la prochaine entrée en VR)', 0.6, 1, 0.1 )}
				${check( 'vrFps', 'Compteur d\'images en VR', 'images par seconde dans le casque' )}
			</div>
		</div>
		<details class="bindings-box"><summary>Commandes du clavier</summary>
			<p class="small">Cliquez sur une touche puis appuyez sur la nouvelle (Échap : annuler).</p>
			<div class="bindings"></div>
			<button type="button" class="btn small" data-reset-keys>Touches par défaut</button>
		</details>
		<p class="small settings-live" aria-live="polite"></p>
		<div class="buttons"><button type="button" class="btn" data-reset-all>Tout rétablir</button>
			<button type="button" class="btn primary" data-act="settings-back">Retour</button></div>`;
	overlay.appendChild( section );

	const live = section.querySelector( '.settings-live' );
	const get = ( path ) => path.split( '.' ).reduce( ( o, k ) => o[ k ], settings );
	const set = ( path, v ) => {

		const keys = path.split( '.' ), last = keys.pop();
		keys.reduce( ( o, k ) => o[ k ], settings )[ last ] = v;

	};

	const format = {
		fov: ( v ) => `${v}°`, sensitivity: ( v ) => `× ${Number( v ).toFixed( 2 ).replace( '.', ',' )}`,
		'volume.master': pct, 'volume.ambience': pct, 'volume.breathing': pct, vrVignette: ( v ) => ( v > 0 ? pct( v ) : 'jamais' ), vrResolution: pct
	};

	function refresh() {

		for ( const fs of section.querySelectorAll( 'fieldset[data-setting]' ) ) {

			const v = String( get( fs.dataset.setting ) );
			for ( const r of fs.querySelectorAll( 'input' ) ) {

				r.checked = r.value === v;
				r.parentElement.classList.toggle( 'selected', r.checked );

			}

		}

		for ( const input of section.querySelectorAll( 'input[type=range]' ) ) {

			const v = get( input.dataset.setting );
			input.value = v;
			input.nextElementSibling.textContent = format[ input.dataset.setting ]( v );

		}

		for ( const c of section.querySelectorAll( 'input[type=checkbox]' ) ) c.checked = get( c.dataset.setting );
		renderBindings();

	}

	function changed( key ) {

		saveSettings( localStorage, settings );
		apply( settings, key );

	}

	section.addEventListener( 'change', ( e ) => {

		const t = e.target;
		if ( t.type === 'radio' ) {

			const key = t.closest( 'fieldset' ).dataset.setting;
			set( key, key === 'textSize' ? Number( t.value ) : t.value );
			if ( key === 'quality' ) live.textContent = 'La qualité changera au prochain chargement de la page.';
			refresh();
			changed( key );

		} else if ( t.type === 'checkbox' ) {

			set( t.dataset.setting, t.checked );
			changed( t.dataset.setting );

		}

	} );

	section.addEventListener( 'input', ( e ) => {

		const t = e.target;
		if ( t.type !== 'range' ) return;
		set( t.dataset.setting, Number( t.value ) );
		t.nextElementSibling.textContent = format[ t.dataset.setting ]( Number( t.value ) );
		changed( t.dataset.setting );

	} );

	// --- Touches ---
	let waiting = null; // action en attente d'une touche
	let layout = null;  // disposition réelle du clavier (Chrome), sinon noms QWERTY
	if ( navigator.keyboard && navigator.keyboard.getLayoutMap ) {

		navigator.keyboard.getLayoutMap().then( ( m ) => { layout = m; renderBindings(); } ).catch( () => {} );

	}

	function renderBindings() {

		const b = effectiveBindings( settings );
		section.querySelector( '.bindings' ).innerHTML = ACTIONS.map( ( [ action, label ] ) => {

			const keys = b[ action ];
			const text = waiting === action ? 'Appuyez sur une touche…' : keys.length ? keys.map( ( k ) => keyLabel( k, layout ) ).join( ' / ' ) : 'aucune';
			return `<span>${label}</span><button type="button" class="btn small key${waiting === action ? ' waiting' : ''}" data-bind="${action}" aria-label="${label} : ${text}">${text}</button>`;

		} ).join( '' );

	}

	section.addEventListener( 'click', ( e ) => {

		const b = e.target.closest( '[data-bind]' );
		if ( b ) {

			waiting = b.dataset.bind;
			renderBindings();
			section.querySelector( `[data-bind="${waiting}"]` ).focus();
			return;

		}

		if ( e.target.closest( '[data-reset-keys]' ) ) {

			settings.bindings = {};
			waiting = null;
			refresh();
			changed( 'bindings' );
			live.textContent = 'Touches par défaut rétablies.';

		} else if ( e.target.closest( '[data-reset-all]' ) ) {

			Object.assign( settings, defaultSettings( { reduceMotion: matchMedia( '(prefers-reduced-motion: reduce)' ).matches } ) );
			waiting = null;
			refresh();
			for ( const key of [ 'fov', 'sensitivity', 'invertY', 'volume', 'reduceMotion', 'textSize', 'vrTurn', 'vrVignette', 'vrSwim', 'vrResolution', 'vrFps', 'bindings', 'quality' ] ) changed( key );
			live.textContent = 'Réglages rétablis.';

		}

	} );

	// Capture de la touche, avant tout autre écouteur (le jeu, le carnet, Échap des écrans).
	addEventListener( 'keydown', ( e ) => {

		if ( ! waiting ) return;
		e.preventDefault();
		e.stopImmediatePropagation();
		const action = waiting;
		waiting = null;
		if ( e.code !== 'Escape' && e.code ) {

			settings.bindings = bindKey( settings, action, e.code );
			changed( 'bindings' );
			live.textContent = `${ACTIONS.find( ( a ) => a[ 0 ] === action )[ 1 ]} : ${keyLabel( e.code, layout )}.`;

		}

		renderBindings();
		section.querySelector( `[data-bind="${action}"]` ).focus();

	}, { capture: true } );

	refresh();
	return { refresh };

}
