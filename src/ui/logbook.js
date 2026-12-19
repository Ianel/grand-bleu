// Carnet de plongée (L, ou bouton « Carnet ») : statistiques, fiches des espèces (observées ou
// non), photos exportables. Un écran de plus dans #overlay ; open(fromDive) dit où revenir.

const fmtMin = ( s ) => s >= 3600 ? `${Math.floor( s / 3600 )} h ${String( Math.floor( s % 3600 / 60 ) ).padStart( 2, '0' )}` : `${Math.floor( s / 60 )} min`;
const fmtDate = ( t ) => new Date( t ).toLocaleDateString( 'fr-FR', { day: 'numeric', month: 'short', year: 'numeric' } );
const esc = ( s ) => String( s ).replace( /[&<>"]/g, ( c ) => ( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } )[ c ] );

export function createLogbook( { overlay, screens, store, sheets, worldName } ) {

	const el = document.createElement( 'section' );
	el.className = 'panel wide screen logbook';
	el.dataset.screen = 'logbook';
	el.hidden = true;
	el.innerHTML = `
		<h2>Carnet de plongée</h2>
		<div class="tabs" role="tablist">
			<button class="tab selected" role="tab" data-tab="species">Espèces</button>
			<button class="tab" role="tab" data-tab="dives">Plongées</button>
			<button class="tab" role="tab" data-tab="photos">Photos</button>
		</div>
		<div class="tab-body" role="tabpanel" aria-live="polite"></div>
		<div class="buttons"><button class="btn primary" data-lb="close">Fermer</button></div>`;
	overlay.appendChild( el );
	const body = el.querySelector( '.tab-body' );
	let tab = 'species', back = null, urls = [], isOpen = false;

	function release() {

		for ( const u of urls ) URL.revokeObjectURL( u );
		urls = [];

	}

	async function render() {

		release();
		for ( const b of el.querySelectorAll( '.tab' ) ) {

			b.classList.toggle( 'selected', b.dataset.tab === tab );
			b.setAttribute( 'aria-selected', String( b.dataset.tab === tab ) );

		}

		const [ species, dives, photos ] = await Promise.all( [ store.species(), store.dives(), store.photos() ] );
		const seen = new Map( species.map( ( s ) => [ s.id, s ] ) );
		const ids = Object.keys( sheets );

		if ( tab === 'species' ) {

			const count = ids.filter( ( id ) => seen.has( id ) ).length;
			body.innerHTML = `<p class="lb-sum">${worldName} : ${count} espèce${count > 1 ? 's' : ''} sur ${ids.length}. Regardez un animal quelques secondes, ou photographiez-le.</p>
				<div class="sheets">${ids.map( ( id ) => {

					const f = sheets[ id ], s = seen.get( id );
					if ( ! s ) return `<article class="sheet unknown"><h3>?</h3><p>Pas encore observée</p></article>`;
					return `<article class="sheet"><h3>${esc( f.name )}</h3><p class="latin">${esc( f.latin )} — ${esc( f.size )}</p>
						${f.status ? `<p class="status">${esc( f.status )}</p>` : ''}
						<ul>${f.facts.map( ( t ) => `<li>${esc( t )}</li>` ).join( '' )}</ul>
						<p class="seen">Vue ${s.count} fois, la première le ${fmtDate( s.first )}</p></article>`;

				} ).join( '' )}</div>`;

		} else if ( tab === 'dives' ) {

			const total = dives.reduce( ( a, d ) => a + d.duration, 0 );
			const deepest = dives.reduce( ( a, d ) => Math.max( a, d.maxDepth ), 0 );
			const dist = dives.reduce( ( a, d ) => a + d.distance, 0 );
			body.innerHTML = `<dl class="stats">
				<dt>Plongées</dt><dd>${dives.length}</dd>
				<dt>Temps sous l'eau</dt><dd>${fmtMin( total )}</dd>
				<dt>Profondeur max.</dt><dd>${deepest.toFixed( 1 )} m</dd>
				<dt>Distance nagée</dt><dd>${( dist / 1000 ).toFixed( 2 )} km</dd>
				<dt>Espèces</dt><dd>${seen.size}</dd>
				<dt>Photos</dt><dd>${photos.length}</dd></dl>
				<ol class="dive-list">${dives.slice().reverse().slice( 0, 30 ).map( ( d ) => `<li>${fmtDate( d.start )} — ${esc( d.worldName )}, ${fmtMin( d.duration )}, ${d.maxDepth.toFixed( 1 )} m${d.mode === 'realistic' ? ', réaliste' : ''}</li>` ).join( '' ) || '<li>Aucune plongée terminée.</li>'}</ol>
				${store.persistent ? '' : '<p class="lb-sum">Sauvegarde indisponible dans ce navigateur : le carnet sera perdu en fermant la page.</p>'}`;

		} else {

			body.innerHTML = photos.length ? `<p class="lb-sum">${photos.length} photo${photos.length > 1 ? 's' : ''}. <button class="btn small" data-lb="export-all">Tout exporter</button></p>
				<div class="photos">${photos.slice().reverse().map( ( p ) => {

					const u = URL.createObjectURL( p.blob );
					urls.push( u );
					const label = p.species && sheets[ p.species ] ? sheets[ p.species ].name : 'Récif';
					return `<figure><img src="${u}" alt="${esc( label )}"><figcaption>${esc( label )}, ${p.depth.toFixed( 0 )} m — ${fmtDate( p.date )}
						<a class="btn small" href="${u}" download="${fileName( p )}">Exporter</a></figcaption></figure>`;

				} ).join( '' )}</div>` : '<p class="lb-sum">Aucune photo. Clic droit pendant la plongée pour photographier.</p>';

		}

	}

	function fileName( p ) {

		const d = new Date( p.date );
		const stamp = `${d.getFullYear()}${String( d.getMonth() + 1 ).padStart( 2, '0' )}${String( d.getDate() ).padStart( 2, '0' )}-${String( d.getHours() ).padStart( 2, '0' )}${String( d.getMinutes() ).padStart( 2, '0' )}${String( d.getSeconds() ).padStart( 2, '0' )}`;
		return `grand-bleu-${stamp}-${p.species || 'recif'}.jpg`;

	}

	el.addEventListener( 'click', ( e ) => {

		const t = e.target.closest( '[data-tab]' );
		if ( t ) { tab = t.dataset.tab; render(); return; }
		const a = e.target.closest( '[data-lb]' );
		if ( ! a ) return;
		if ( a.dataset.lb === 'close' ) close();
		else if ( a.dataset.lb === 'export-all' ) {

			// Un téléchargement par photo, espacés (les navigateurs bloquent les rafales).
			const links = [ ...el.querySelectorAll( 'figure a[download]' ) ];
			links.forEach( ( l, i ) => setTimeout( () => l.click(), i * 300 ) );

		}

	} );

	function close() {

		release();
		isOpen = false;
		const b = back;
		back = null;
		if ( b ) b();

	}

	return {
		get open() {

			return isOpen && screens.current === 'logbook';

		},
		/** onClose : où revenir (reprendre la plongée, ou l'écran précédent). */
		show( onClose ) {

			back = onClose;
			isOpen = true;
			screens.show( 'logbook' );
			return render();

		},
		close
	};

}
