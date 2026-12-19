// Compteur d'images dans le casque (réglage « Compteur d'images en VR », ou ?debug=1) : images
// par seconde réelles (horloge murale, pas le delta borné), pire image de la seconde, et la
// résolution VR demandée. Petit panneau en haut à gauche du champ, enfant de la caméra.

import * as THREE from 'three/webgpu';

export function createFpsMeter( camera ) {

	const canvas = document.createElement( 'canvas' );
	canvas.width = 256; canvas.height = 96;
	const ctx = canvas.getContext( '2d' );
	const texture = new THREE.CanvasTexture( canvas );
	texture.colorSpace = THREE.SRGBColorSpace;
	const mat = new THREE.MeshBasicNodeMaterial( { map: texture, transparent: true, depthTest: false, depthWrite: false } );
	mat.fog = false;
	const plate = new THREE.Mesh( new THREE.PlaneGeometry( 0.16, 0.06 ), mat );
	plate.position.set( - 0.32, 0.26, - 1.2 );
	plate.renderOrder = 1003;
	plate.frustumCulled = false;
	plate.visible = false;
	camera.add( plate );

	let frames = 0, start = 0, last = 0, worst = 0;

	function draw( fps, worstMs, scale ) {

		ctx.clearRect( 0, 0, 256, 96 );
		ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
		ctx.fillRect( 0, 0, 256, 96 );
		ctx.textBaseline = 'middle';
		ctx.fillStyle = fps >= 70 ? '#7dffa0' : fps >= 60 ? '#ffd86b' : '#ff7a6b';
		ctx.font = '700 44px system-ui, sans-serif';
		ctx.fillText( `${fps} img/s`, 12, 32 );
		ctx.fillStyle = '#cfe6f2';
		ctx.font = '400 24px system-ui, sans-serif';
		ctx.fillText( `pire ${worstMs.toFixed( 0 )} ms · rés. ${Math.round( scale * 100 )} %`, 12, 74 );
		texture.needsUpdate = true;

	}

	return {
		/** À appeler une fois par image affichée. */
		update( show, scale ) {

			plate.visible = show;
			const now = performance.now();
			if ( ! show ) { start = 0; return; }
			if ( start === 0 ) { start = last = now; frames = 0; worst = 0; return; }
			frames ++;
			worst = Math.max( worst, now - last );
			last = now;
			if ( now - start >= 1000 ) {

				draw( Math.round( frames * 1000 / ( now - start ) ), worst, scale );
				start = now; frames = 0; worst = 0;

			}

		}
	};

}
