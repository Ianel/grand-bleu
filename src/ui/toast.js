// Messages brefs en bas de l'écran (retour des commandes). Pas d'information essentielle ici.

export function createToast() {

	const el = document.createElement( 'div' );
	el.id = 'toast';
	document.body.appendChild( el );
	let timer = 0;

	return function toast( text, ms = 1600 ) {

		el.textContent = text;
		el.classList.add( 'visible' );
		clearTimeout( timer );
		timer = setTimeout( () => el.classList.remove( 'visible' ), ms );

	};

}
