// Entrées → intentions. Clavier (event.code : AZERTY et QWERTY), souris, manette.
// Les contrôleurs VR écrivent dans le même objet (src/xr/controllers.js).

export const DEFAULT_BINDINGS = {
	forward: [ 'KeyW', 'ArrowUp' ],
	back: [ 'KeyS', 'ArrowDown' ],
	left: [ 'KeyA', 'ArrowLeft' ],
	right: [ 'KeyD', 'ArrowRight' ],
	ascend: [ 'Space' ],
	descend: [ 'KeyC' ],
	sprint: [ 'ShiftLeft', 'ShiftRight' ],
	purge: [ 'KeyQ' ],        // touche physique « A » en AZERTY
	inflate: [ 'KeyE' ],
	lamp: [ 'KeyF' ],
	scooter: [ 'KeyR' ],
	computer: [ 'Tab' ],
	logbook: [ 'KeyL' ],
	map: [ 'key:m' ] // « key: » = par la lettre produite (M est à des places différentes selon le clavier)
};

export function createIntents() {

	return {
		move: { x: 0, y: 0 },      // x : latéral, y : avant
		look: { dx: 0, dy: 0 },    // radians accumulés depuis la dernière image
		ascend: 0,                 // -1 … +1
		sprint: false,
		bcd: 0,                    // -1 purger, +1 gonfler
		snapTurn: 0,               // -1 / +1 (VR)
		thrust: { x: 0, y: 0, z: 0 }, // m/s², repère monde : nage par gestes des bras (VR)
		pressed: { lamp: false, interact: false, photo: false, computer: false, logbook: false, scooter: false, map: false }
	};

}

const dz = ( v ) => ( Math.abs( v ) < 0.15 ? 0 : v );

export class Input {

	constructor( element, { sensitivity = 0.0022, invertY = false, bindings = DEFAULT_BINDINGS } = {} ) {

		this.element = element;
		this.intents = createIntents();
		this.sensitivity = sensitivity;
		this.lookScale = 1;   // multiplicateur des réglages (souris et manette)
		this.invertY = invertY;
		this.codeToAction = new Map();
		this.keyToAction = new Map();
		this.held = new Set();
		this.setBindings( bindings );
		this.enabled = false;
		this.wasLocked = false;
		this.xrActive = false;
		this.onPause = null;

		addEventListener( 'keydown', ( e ) => this._key( e, true ) );
		addEventListener( 'keyup', ( e ) => this._key( e, false ) );
		addEventListener( 'blur', () => this.held.clear() );
		document.addEventListener( 'mousemove', ( e ) => {

			if ( ! this.enabled ) return;
			// Regard : pointeur capturé, ou à défaut glisser avec le bouton gauche enfoncé
			// (si le navigateur refuse la capture, par exemple juste après Échap).
			const locked = document.pointerLockElement === this.element;
			if ( ! locked && ! ( e.buttons & 1 ) ) return;
			const s = this.sensitivity * this.lookScale;
			this.intents.look.dx -= e.movementX * s;
			this.intents.look.dy -= e.movementY * s * ( this.invertY ? - 1 : 1 );

		} );
		element.addEventListener( 'mousedown', ( e ) => {

			if ( ! this.enabled || e.target.closest( 'button' ) ) return;
			if ( document.pointerLockElement !== this.element ) { this.lock(); return; }
			if ( e.button === 0 ) this.intents.pressed.interact = true;
			if ( e.button === 2 ) this.intents.pressed.photo = true;

		} );
		element.addEventListener( 'contextmenu', ( e ) => e.preventDefault() );
		document.addEventListener( 'pointerlockchange', () => {

			const locked = document.pointerLockElement === this.element;
			if ( locked ) this.wasLocked = true;
			if ( ! locked && this.wasLocked && this.enabled && ! this.xrActive ) {

				this.wasLocked = false;
				this.pause();

			}

		} );

	}

	pause() {

		this.held.clear();
		if ( this.onPause ) this.onPause();

	}

	/** Touches : action → [event.code, ou « key:lettre »]. */
	setBindings( bindings ) {

		this.codeToAction.clear();
		this.keyToAction.clear();
		for ( const [ action, codes ] of Object.entries( bindings ) ) for ( const c of codes ) {

			if ( c.startsWith( 'key:' ) ) this.keyToAction.set( c.slice( 4 ), action );
			else this.codeToAction.set( c, action );

		}

		this.held.clear();

	}

	lock() {

		// Chrome refuse la capture pendant ~1 s après un Échap : le regard au glisser prend le relais.
		const p = this.element.requestPointerLock && this.element.requestPointerLock();
		if ( p && p.catch ) p.catch( () => {} );

	}

	_key( e, down ) {

		// Échap : pause. Pointeur capturé : on le libère (la pause suit via pointerlockchange) ;
		// sinon (regard au glisser) : pause directe.
		if ( down && e.code === 'Escape' && this.enabled && ! this.xrActive ) {

			if ( document.pointerLockElement === this.element ) document.exitPointerLock();
			else this.pause();
			return;

		}

		if ( ! this.enabled && down ) return;
		const action = this.codeToAction.get( e.code ) || ( e.key && this.keyToAction.get( e.key.toLowerCase() ) );
		if ( ! action ) return;
		if ( e.code === 'Tab' || e.code === 'Space' ) e.preventDefault();
		if ( down ) {

			if ( ! this.held.has( action ) && action in this.intents.pressed ) this.intents.pressed[ action ] = true;
			this.held.add( action );

		} else this.held.delete( action );

	}

	/** Calcule les intentions continues (appelé une fois par image, avant la logique du joueur). */
	poll() {

		const i = this.intents;
		const h = this.held;
		if ( this.xrActive ) return i; // les contrôleurs VR remplissent les intentions
		if ( ! this.enabled ) {

			i.move.x = 0; i.move.y = 0; i.ascend = 0; i.sprint = false; i.bcd = 0;
			return i;

		}

		i.move.x = ( h.has( 'right' ) ? 1 : 0 ) - ( h.has( 'left' ) ? 1 : 0 );
		i.move.y = ( h.has( 'forward' ) ? 1 : 0 ) - ( h.has( 'back' ) ? 1 : 0 );
		i.ascend = ( h.has( 'ascend' ) ? 1 : 0 ) - ( h.has( 'descend' ) ? 1 : 0 );
		i.sprint = h.has( 'sprint' );
		i.bcd = ( h.has( 'inflate' ) ? 1 : 0 ) - ( h.has( 'purge' ) ? 1 : 0 );
		this._gamepad( i );
		return i;

	}

	_gamepad( i ) {

		const pads = navigator.getGamepads ? navigator.getGamepads() : null;
		if ( ! pads ) return;
		for ( let k = 0; k < pads.length; k ++ ) {

			const p = pads[ k ];
			if ( ! p || p.mapping !== 'standard' ) continue;
			i.move.x += dz( p.axes[ 0 ] );
			i.move.y -= dz( p.axes[ 1 ] );
			i.look.dx -= dz( p.axes[ 2 ] ) * 0.04 * this.lookScale;
			i.look.dy -= dz( p.axes[ 3 ] ) * 0.03 * this.lookScale * ( this.invertY ? - 1 : 1 );
			i.ascend += ( p.buttons[ 0 ].pressed ? 1 : 0 ) - ( p.buttons[ 1 ].pressed ? 1 : 0 );
			i.bcd += ( p.buttons[ 5 ].pressed ? 1 : 0 ) - ( p.buttons[ 4 ].pressed ? 1 : 0 );
			i.sprint = i.sprint || p.buttons[ 7 ].value > 0.5;
			if ( p.buttons[ 2 ].pressed && ! this._padLamp ) i.pressed.lamp = true;
			this._padLamp = p.buttons[ 2 ].pressed;
			if ( p.buttons[ 8 ] && p.buttons[ 8 ].pressed && ! this._padMap ) i.pressed.map = true; // Select / Vue
			this._padMap = !! ( p.buttons[ 8 ] && p.buttons[ 8 ].pressed );

		}

	}

	/** Remet à zéro les entrées ponctuelles après leur traitement. */
	consume() {

		const i = this.intents;
		i.look.dx = 0; i.look.dy = 0; i.snapTurn = 0;
		for ( const k in i.pressed ) i.pressed[ k ] = false;

	}

}
