// Contact avec le récif : la colonie de corail heurtée pâlit (compte au bilan), rappel discret
// sur l'ordinateur (au plus toutes les 30 s) ; sans combinaison, égratignure : léger voile rouge
// sur les bords, sans sang.

export function createReefContact( { W, dive, computer } ) {

	const touch = { type: null, fresh: false };
	let touchTimer = 0, scratchTimer = 0, warnTimer = 0;
	const el = document.createElement( 'div' );
	el.id = 'scratch';
	document.body.appendChild( el );

	return {
		update( dt, state ) {

			touchTimer -= dt; scratchTimer -= dt; warnTimer -= dt;
			if ( ! state.coralContact || touchTimer > 0 || ! dive.state.active ) return;
			touchTimer = 0.4;
			const c = state.contact;
			W.damage.touch( c[ 0 ], c[ 1 ], c[ 2 ], touch );
			if ( ! touch.type ) return; // roche : pas de dégât
			if ( touch.fresh ) dive.state.record.coral ++;
			if ( warnTimer <= 0 ) { warnTimer = 30; computer.remind( 'Corail : distance !' ); }
			if ( dive.state.choices.wetsuit || scratchTimer > 0 ) return;
			scratchTimer = 2;
			el.classList.remove( 'on' );
			void el.offsetWidth; // relance l'animation
			el.classList.add( 'on' );
			computer.remind( 'Égratignure', 3 );

		}
	};

}
