// Ordinateur de plongée au poignet gauche : profondeur, durée, air, vitesse de remontée,
// température, cap ; alertes (mode Réaliste) et rappels discrets. Écran rétroéclairé : une
// texture de canvas sur un matériau non éclairé, sans brume (lisible à 0,3 m).
// Redessiné 4 fois par seconde. En mode Détente : ni air ni alertes.

import * as THREE from 'three/webgpu';

const PX = 256;
const REDRAW = 0.25;

export function createWristComputer( parent ) {

	const canvas = document.createElement( 'canvas' );
	canvas.width = canvas.height = PX;
	const ctx = canvas.getContext( '2d' );
	const texture = new THREE.CanvasTexture( canvas );
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.anisotropy = 4;

	const group = new THREE.Group();
	group.name = 'wristComputer';
	const caseMat = new THREE.MeshStandardNodeMaterial( { color: 0x23272b, roughness: 0.5, metalness: 0.3 } );
	const shell = new THREE.Mesh( new THREE.CylinderGeometry( 0.031, 0.033, 0.014, 32 ), caseMat );
	const strap = new THREE.Mesh( new THREE.BoxGeometry( 0.095, 0.006, 0.03 ), new THREE.MeshStandardNodeMaterial( { color: 0x111315, roughness: 0.9 } ) );
	strap.position.y = - 0.006;
	const screenMat = new THREE.MeshBasicNodeMaterial( { map: texture } );
	screenMat.fog = false;
	const screen = new THREE.Mesh( new THREE.CircleGeometry( 0.0275, 40 ), screenMat );
	// Midi du cadran perpendiculaire à l'avant-bras, vers l'extérieur (comme une montre).
	screen.rotation.set( - Math.PI / 2, 0, Math.PI / 2 );
	screen.position.y = 0.0075;
	group.add( shell, strap, screen );
	// Sur le dessus de l'avant-bras gauche, près du poignet, écran tourné vers le plongeur.
	group.position.set( 0, 0.04, 0.035 );
	group.rotation.set( 0.25, 0, 0 );
	parent.add( group );
	group.traverse( ( m ) => { if ( m.isMesh ) m.frustumCulled = false; } );

	let timer = REDRAW, blink = 0;
	let message = '', messageTime = 0;

	function txt( s, x, y, size, color = '#e8f6ff', align = 'center', weight = '600' ) {

		ctx.font = `${weight} ${size}px system-ui, sans-serif`;
		ctx.textAlign = align;
		ctx.fillStyle = color;
		ctx.fillText( s, x, y );

	}

	function draw( d ) {

		const c = PX / 2;
		ctx.fillStyle = '#071118';
		ctx.fillRect( 0, 0, PX, PX );
		ctx.textBaseline = 'middle';
		const alert = d.fastAscent || d.tooDeep || d.air !== null && d.air <= 0;
		const flash = blink % 2 === 0;

		// Profondeur (grande) et durée.
		txt( d.depth.toFixed( 1 ), c, 92, 64, d.tooDeep && flash ? '#ff5a4f' : '#ffffff', 'center', '700' );
		txt( 'm', c + 72, 104, 20, '#9fc4d6' );
		txt( `${Math.floor( d.time / 60 )}:${String( Math.floor( d.time % 60 ) ).padStart( 2, '0' )}`, c, 42, 26, '#9fc4d6' );

		// Air (mode Réaliste) : pression et jauge.
		if ( d.air !== null ) {

			const low = d.airLow;
			txt( `${Math.round( d.air )} bar`, c, 142, 26, low && flash ? '#ff5a4f' : low ? '#ffb347' : '#e8f6ff' );
			ctx.fillStyle = '#1b2f3b';
			ctx.fillRect( 58, 160, 140, 8 );
			ctx.fillStyle = low ? '#ffb347' : '#5fd0f0';
			ctx.fillRect( 58, 160, 140 * Math.max( 0, Math.min( 1, d.air / 200 ) ), 8 );

		} else txt( 'Détente', c, 146, 20, '#6f8f9f', 'center', '500' );

		// Vitesse verticale : flèches (une par 3 m/min), rouges au-delà de 9 m/min.
		const up = Math.max( 0, Math.min( 5, Math.round( d.rate / 3 ) ) );
		for ( let i = 0; i < 5; i ++ ) {

			ctx.fillStyle = i < up ? ( d.fastAscent ? '#ff5a4f' : '#5fd0f0' ) : '#1b2f3b';
			const y = 150 - i * 14;
			ctx.beginPath(); ctx.moveTo( 30, y ); ctx.lineTo( 40, y - 8 ); ctx.lineTo( 50, y ); ctx.closePath(); ctx.fill();

		}

		// Température et cap.
		txt( `${d.temperature} °C`, 70, 192, 18, '#9fc4d6', 'center', '500' );
		const dirs = [ 'N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO' ];
		txt( `${dirs[ Math.round( d.heading / 45 ) % 8 ]} ${Math.round( d.heading )}°`, 186, 192, 18, '#9fc4d6', 'center', '500' );

		// Ligne d'état : alerte, palier, ou rappel.
		let line = '', color = '#ffb347';
		if ( d.fastAscent ) { line = 'REMONTÉE TROP RAPIDE'; color = '#ff5a4f'; }
		else if ( d.tooDeep ) { line = 'TROP PROFOND'; color = '#ff5a4f'; }
		else if ( d.stop === 'running' ) { const r = Math.max( 0, 180 - d.stopTime ); line = `PALIER ${Math.floor( r / 60 )}:${String( Math.floor( r % 60 ) ).padStart( 2, '0' )}`; color = '#5fd0f0'; }
		else if ( d.stop === 'required' && d.depth < 12 ) line = 'PALIER 3 min à 5 m';
		else if ( d.airLow ) line = 'RÉSERVE';
		else if ( messageTime > 0 ) { line = message; color = '#ffd27a'; }
		if ( line && ( ! alert || flash ) ) txt( line, c, 224, line.length > 16 ? 15 : 18, color, 'center', '700' );

		// Lunette.
		ctx.strokeStyle = alert && flash ? '#ff5a4f' : '#24475a';
		ctx.lineWidth = 6;
		ctx.beginPath(); ctx.arc( c, c, c - 4, 0, Math.PI * 2 ); ctx.stroke();
		texture.needsUpdate = true;

	}

	return {
		group,
		/** Rappel discret (ex. corail touché), affiché quelques secondes. */
		remind( text, seconds = 6 ) {

			message = text;
			messageTime = seconds;
			timer = REDRAW;

		},
		update( dt, readout ) {

			messageTime = Math.max( 0, messageTime - dt );
			timer += dt;
			if ( timer < REDRAW ) return;
			timer = 0;
			blink ++;
			draw( readout );

		}
	};

}
