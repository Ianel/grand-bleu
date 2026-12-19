// Écrans hors plongée : accueil, choix du monde, équipement et mode, avertissement (premier
// lancement), pause, bilan. Les choix sont mémorisés (localStorage). Aucune logique de jeu ici :
// les écrans signalent des décisions (onDive, onResume, onEnd…), main.js agit.

import { formatDuration, averageDepth } from '../dive/record.js';

const PREFS = 'grandbleu.prefs';
const WARNED = 'grandbleu.warning';
const NEXT = 'grandbleu.next'; // écran à rouvrir après un changement de monde (rechargement)

/** Dernier monde choisi (préférences), ou null. */
export function savedWorld() {

	return safeRead( PREFS ).world || null;

}

const KEYS = `
	<dt>Z Q S D / flèches</dt><dd>nager (W A S D en QWERTY)</dd>
	<dt>Souris</dt><dd>regarder (ou glisser, bouton gauche enfoncé)</dd>
	<dt>Espace / C</dt><dd>monter / descendre</dd>
	<dt>Maj</dt><dd>nager vite</dd>
	<dt>A / E</dt><dd>purger / gonfler le gilet (Q / E en QWERTY)</dd>
	<dt>F</dt><dd>lampe</dd>
	<dt>R</dt><dd>scooter</dd>
	<dt>Tab</dt><dd>ordinateur de plongée en gros plan</dd>
	<dt>Clic gauche</dt><dd>interagir (remonter à bord…)</dd>
	<dt>Clic droit</dt><dd>appareil photo</dd>
	<dt>L</dt><dd>carnet</dd>
	<dt>M</dt><dd>carte du récif</dd>
	<dt>Échap</dt><dd>pause</dd>`;

function choice( name, label, options ) {

	return `<fieldset class="choice" data-name="${name}"><legend>${label}</legend>${options.map( ( [ v, t, d ] ) =>
		`<button type="button" class="opt" data-value="${v}"><strong>${t}</strong><span>${d}</span></button>` ).join( '' )}</fieldset>`;

}

export function createScreens( { worlds, loaded } ) {

	const overlay = document.getElementById( 'overlay' );
	overlay.innerHTML = `
	<section class="panel screen" data-screen="home">
		<h1>Grand Bleu</h1>
		<p class="subtitle">Plongée contemplative</p>
		<div class="buttons column">
			<button class="btn primary" data-go="world">Nouvelle plongée</button>
			<button class="btn" data-act="logbook">Carnet</button>
			<button class="btn" data-act="settings">Réglages</button>
		</div>
		<p class="status" aria-live="polite"></p>
		<div class="progress" role="progressbar" aria-label="Chargement du monde" aria-valuemin="0" aria-valuemax="100"><span></span></div>
		<details class="help"><summary>Commandes</summary><dl class="keys">${KEYS}</dl>
			<p class="small">Touches par défaut, modifiables dans Réglages.</p></details>
		<p class="disclaimer">Ce jeu n'est pas un outil de formation à la plongée.</p>
	</section>
	<section class="panel wide screen" data-screen="world">
		<h2>Où plonger ?</h2>
		<div class="cards">${worlds.map( ( w ) => `<button class="card" data-world="${w.id}" ${w.available ? '' : 'disabled'}>
			<strong>${w.name}</strong><span>${w.desc}</span>${w.available ? '' : '<em>bientôt</em>'}</button>` ).join( '' )}</div>
		<div class="buttons"><button class="btn" data-go="home">Retour</button></div>
	</section>
	<section class="panel wide screen" data-screen="gear">
		<h2 class="gear-title">Équipement</h2>
		${choice( 'wetsuit', 'Combinaison', [ [ '1', 'Avec', 'néoprène 5 mm, gants' ], [ '0', 'Sans', 'plus léger, on a froid plus vite' ] ] )}
		${choice( 'mode', 'Mode', [ [ 'relax', 'Détente', 'air illimité, gilet assisté, aucune alerte' ], [ 'realistic', 'Réaliste', 'air, paliers, vitesse de remontée' ] ] )}
		${choice( 'time', 'Heure', [ [ 'day', 'Jour', 'soleil haut' ], [ 'dusk', 'Fin de journée', 'lumière rasante' ], [ 'night', 'Nuit', 'à la lampe' ] ] )}
		<p class="status" aria-live="polite"></p>
		<div class="progress" role="progressbar" aria-label="Chargement du monde" aria-valuemin="0" aria-valuemax="100"><span></span></div>
		<div class="buttons"><button class="btn" data-go="world">Retour</button>
			<button class="btn primary" data-act="dive" disabled>Se mettre à l'eau</button><span class="vr-slot"></span></div>
	</section>
	<section class="panel screen" data-screen="warning">
		<h2>Avant de plonger</h2>
		<p class="warning">Ce jeu n'est pas un outil de formation à la plongée.</p>
		<p class="small">La plongée réelle s'apprend avec un moniteur diplômé. Les règles simulées ici
		(air, paliers, vitesse de remontée) sont simplifiées.</p>
		<div class="buttons"><button class="btn primary" data-act="warned">J'ai compris</button></div>
	</section>
	<section class="panel screen" data-screen="pause">
		<h2>Pause</h2>
		<div class="buttons column">
			<button class="btn primary" data-act="resume">Reprendre</button>
			<button class="btn" data-act="logbook">Carnet</button>
			<button class="btn" data-act="settings">Réglages</button>
			<button class="btn" data-act="end">Terminer la plongée</button>
		</div>
		<span class="vr-slot"></span>
		<details class="help"><summary>Commandes</summary><dl class="keys">${KEYS}</dl></details>
	</section>
	<section class="panel wide screen" data-screen="debrief">
		<h2>Bilan de plongée</h2>
		<p class="end-reason"></p>
		<dl class="stats"></dl>
		<div class="buttons">
			<button class="btn primary" data-act="again">Nouvelle plongée</button>
			<button class="btn" data-act="logbook">Carnet</button>
			<button class="btn" data-go="home">Accueil</button>
		</div>
	</section>`;

	const prefs = Object.assign( { wetsuit: '1', mode: 'relax', time: 'day' }, safeRead( PREFS ), { world: loaded } );
	const handlers = {};
	let ready = false, current = 'home', settingsBack = 'home', started = false;

	function show( name ) {

		current = name;
		overlay.classList.remove( 'hidden' );
		for ( const s of overlay.querySelectorAll( '.screen' ) ) s.hidden = s.dataset.screen !== name;
		// Clavier : le focus va au premier bouton actif de l'écran affiché (principal d'abord).
		const scr = overlay.querySelector( `.screen[data-screen="${name}"]` );
		const first = scr && ( scr.querySelector( '.btn.primary:not(:disabled)' ) || scr.querySelector( 'button:not(:disabled)' ) );
		// (pas au tout premier écran : personne n'a encore touché au clavier, l'anneau gênerait)
		if ( first && started ) first.focus( { preventScroll: true } );
		started = true;

	}

	function select( group, value ) {

		prefs[ group.dataset.name ] = value;
		for ( const b of group.querySelectorAll( '.opt' ) ) {

			b.classList.toggle( 'selected', b.dataset.value === value );
			b.setAttribute( 'aria-pressed', String( b.dataset.value === value ) );

		}


	}

	for ( const g of overlay.querySelectorAll( '.choice' ) ) {

		select( g, prefs[ g.dataset.name ] );
		g.addEventListener( 'click', ( e ) => {

			const b = e.target.closest( '.opt' );
			if ( b ) select( g, b.dataset.value );

		} );

	}

	overlay.addEventListener( 'click', ( e ) => {

		const go = e.target.closest( '[data-go]' );
		if ( go ) { show( go.dataset.go ); return; }
		const card = e.target.closest( '[data-world]' );
		if ( card ) {

			prefs.world = card.dataset.world;
			if ( prefs.world !== loaded ) {

				// Un autre monde : on recharge la page sur ce monde, puis on rouvre l'équipement.
				localStorage.setItem( PREFS, JSON.stringify( prefs ) );
				sessionStorage.setItem( NEXT, 'gear' );
				if ( handlers.switchWorld ) handlers.switchWorld( prefs.world );
				return;

			}

			show( 'gear' );
			return;

		}

		const act = e.target.closest( '[data-act]' );
		if ( ! act ) return;
		const a = act.dataset.act;
		if ( a === 'dive' ) {

			if ( ! localStorage.getItem( WARNED ) ) { show( 'warning' ); return; }
			dive();

		} else if ( a === 'warned' ) {

			localStorage.setItem( WARNED, '1' );
			dive();

		} else if ( a === 'again' ) show( 'gear' );
		else if ( a === 'settings' ) { settingsBack = current; show( 'settings' ); }
		else if ( a === 'settings-back' ) show( settingsBack );
		else if ( handlers[ a ] ) handlers[ a ]();

	} );

	function dive() {

		localStorage.setItem( PREFS, JSON.stringify( prefs ) );
		if ( handlers.dive ) handlers.dive( choices() );

	}

	function choices() {

		return { world: prefs.world, wetsuit: prefs.wetsuit === '1', mode: prefs.mode, time: prefs.time };

	}

	overlay.querySelector( '.gear-title' ).textContent = `Équipement — ${worlds.find( ( w ) => w.id === loaded ).name}`;
	if ( sessionStorage.getItem( NEXT ) === 'gear' ) { sessionStorage.removeItem( NEXT ); show( 'gear' ); } else show( 'home' );

	return {
		show,
		get current() {

			return current;

		},
		choices,
		hide() {

			overlay.classList.add( 'hidden' );
			// Un bouton caché qui garde le focus serait activé par Espace (monter) : on le libère.
			if ( overlay.contains( document.activeElement ) ) document.activeElement.blur();

		},
		/** Message d'état ; progress (0 à 1) fait avancer la barre de chargement (1 : la cache). */
		status( text, progress ) {

			for ( const s of overlay.querySelectorAll( '.status' ) ) if ( s.textContent !== text ) s.textContent = text;
			if ( progress === undefined ) return;
			for ( const p of overlay.querySelectorAll( '.progress' ) ) {

				p.hidden = progress >= 1;
				p.setAttribute( 'aria-valuenow', String( Math.round( progress * 100 ) ) );
				p.firstElementChild.style.width = `${( progress * 100 ).toFixed( 1 )}%`;

			}

		},
		setReady( ok ) {

			ready = ok;
			overlay.querySelector( '[data-act="dive"]' ).disabled = ! ready;

		},
		/** Enregistre un rappel : dive(choix), resume, end, logbook. */
		on( name, fn ) {

			handlers[ name ] = fn;

		},
		addVRButton( button ) {

			overlay.querySelector( '[data-screen="gear"] .vr-slot' ).appendChild( button );

		},
		/** Bilan : r = fiche (record.js), extra = { speciesNames, poiNames, newSpecies } */
		debrief( r, extra ) {

			const reasons = { boat: 'De retour à bord.', air: 'Panne d\'air : l\'équipage vous a ramené au bateau.', quit: 'Plongée interrompue.' };
			overlay.querySelector( '.end-reason' ).textContent = reasons[ r.end ] || '';
			const s = r.safety || {};
			const rows = [
				[ 'Durée', formatDuration( r.duration ) ],
				[ 'Profondeur max.', `${r.maxDepth.toFixed( 1 )} m` ],
				[ 'Profondeur moyenne', `${averageDepth( r ).toFixed( 1 )} m` ],
				[ 'Distance nagée', `${Math.round( r.distance )} m` ],
				[ 'Air', r.mode === 'realistic' ? `${Math.round( r.airStart )} → ${Math.round( r.airEnd )} bar` : 'illimité (Détente)' ],
				[ 'Lieux visités', extra.poiNames.length ? extra.poiNames.join( ', ' ) : 'aucun' ],
				[ 'Espèces observées', extra.speciesNames.length ? extra.speciesNames.join( ', ' ) + ( extra.newSpecies ? ` (${extra.newSpecies} nouvelle${extra.newSpecies > 1 ? 's' : ''})` : '' ) : 'aucune' ],
				[ 'Photos', String( r.photos ) ],
				[ 'Coraux abîmés', r.coral ? `${r.coral} (à éviter : le corail est vivant)` : 'aucun, bravo' ]
			];
			if ( r.mode === 'realistic' ) {

				rows.push( [ 'Remontées trop rapides', String( s.fastAscents || 0 ) ] );
				rows.push( [ 'Palier de sécurité', s.stopDone ? 'effectué' : s.stopMissed ? 'manqué' : 'non nécessaire' ] );
				if ( s.tooDeep ) rows.push( [ 'Au-delà de 40 m', `${s.tooDeep} fois` ] );

			}

			overlay.querySelector( '.stats' ).innerHTML = rows.map( ( [ k, v ] ) => `<dt>${k}</dt><dd>${v}</dd>` ).join( '' );
			show( 'debrief' );

		}
	};

}

function safeRead( key ) {

	try {

		return JSON.parse( localStorage.getItem( key ) ) || {};

	} catch {

		return {};

	}

}
