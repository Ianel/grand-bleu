// Écran d'accueil / pause (phase 1 : minimal).

export function createMenus() {

	const overlay = document.getElementById( 'overlay' );
	const status = document.getElementById( 'status' );
	const start = document.getElementById( 'start' );
	const vrSlot = document.getElementById( 'vr-slot' );

	return {
		status( text ) {

			status.textContent = text;

		},
		ready( label = 'Plonger' ) {

			start.disabled = false;
			start.textContent = label;

		},
		onStart( fn ) {

			start.addEventListener( 'click', fn );

		},
		addVRButton( button ) {

			vrSlot.appendChild( button );

		},
		show( pausedLabel ) {

			overlay.classList.remove( 'hidden' );
			if ( pausedLabel ) start.textContent = pausedLabel;

		},
		hide() {

			overlay.classList.add( 'hidden' );

		}
	};

}
