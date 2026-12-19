// Contrôleurs VR minimaux (phase 1) : écrivent dans les mêmes intentions que le clavier.
// Stick gauche : nager (direction du regard). Stick droit : X = rotation par paliers,
// Y = monter / descendre (rotation continue si choisie dans les réglages). Gâchette droite :
// sprint. Bouton A / X : lampe.

const dz = ( v ) => ( Math.abs( v ) < 0.2 ? 0 : v );

export function createXRControllers( engine, intents, settings = { vrTurn: 'snap' } ) {

	let snapReady = true;
	let lampReady = true;

	return {
		update( dt ) {

			const session = engine.renderer.xr.getSession();
			if ( ! session ) return;
			intents.move.x = 0; intents.move.y = 0; intents.ascend = 0; intents.sprint = false; intents.bcd = 0;
			const sources = session.inputSources;
			for ( let k = 0; k < sources.length; k ++ ) {

				const src = sources[ k ];
				const gp = src.gamepad;
				if ( ! gp ) continue;
				// Mise en correspondance « xr-standard » : sticks en axes 2 et 3.
				const ax = gp.axes.length >= 4 ? gp.axes[ 2 ] : gp.axes[ 0 ] || 0;
				const ay = gp.axes.length >= 4 ? gp.axes[ 3 ] : gp.axes[ 1 ] || 0;
				if ( src.handedness === 'left' ) {

					intents.move.x += dz( ax );
					intents.move.y -= dz( ay );

				} else if ( src.handedness === 'right' ) {

					intents.ascend -= dz( ay );
					if ( settings.vrTurn === 'smooth' ) intents.look.dx -= dz( ax ) * 1.6 * dt; // 1,6 rad/s au plus
					else if ( Math.abs( ax ) > 0.7 ) {

						if ( snapReady ) intents.snapTurn = ax > 0 ? - 1 : 1;
						snapReady = false;

					} else if ( Math.abs( ax ) < 0.3 ) snapReady = true;
					if ( gp.buttons[ 0 ] && gp.buttons[ 0 ].value > 0.5 ) intents.sprint = true;

				}

				const a = src.handedness === 'right' ? gp.buttons[ 4 ] : null;
				if ( a && a.pressed && lampReady ) { intents.pressed.lamp = true; lampReady = false; }
				if ( a && ! a.pressed ) lampReady = true;

			}

		}
	};

}
