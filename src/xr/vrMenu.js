// Menus dans l'espace (VR) : l'écran HTML affiché (pause, bilan, accueil, équipement…) est
// redessiné sur un panneau flottant ; viser avec une manette et appuyer sur la gâchette clique le
// vrai bouton HTML, donc les mêmes actions qu'à l'écran. Quelques réglages VR en plus sur la pause.
// Écrans trop riches pour un panneau (carnet, réglages complets) : pas proposés en VR.

import * as THREE from 'three/webgpu';

const W = 1024, H = 704, SIZE = 1.1; // pixels ; largeur du panneau (m)
const SKIP = new Set( [ 'logbook', 'settings' ] );
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3();
const _inv = new THREE.Matrix4();

export function createVRMenu( { engine, overlay, extras } ) {

	const canvas = document.createElement( 'canvas' );
	canvas.width = W; canvas.height = H;
	const ctx = canvas.getContext( '2d' );
	const texture = new THREE.CanvasTexture( canvas );
	texture.colorSpace = THREE.SRGBColorSpace;
	const mat = new THREE.MeshBasicNodeMaterial( { map: texture, transparent: true, depthTest: false, depthWrite: false } );
	mat.fog = false;
	const panel = new THREE.Mesh( new THREE.PlaneGeometry( SIZE, SIZE * H / W ), mat );
	panel.renderOrder = 1001;
	panel.visible = false;
	panel.frustumCulled = false;
	engine.playerRig.add( panel );

	// Rayons des manettes (espace de visée) : un trait et un point.
	const rays = [];
	const lineMat = new THREE.LineBasicNodeMaterial( { color: 0xffd86b, transparent: true, opacity: 0.8, depthTest: false } );
	lineMat.fog = false;
	const dotMat = new THREE.MeshBasicNodeMaterial( { color: 0xffd86b, depthTest: false } );
	dotMat.fog = false;
	const dot = new THREE.Mesh( new THREE.CircleGeometry( 0.008, 16 ), dotMat );
	dot.renderOrder = 1002;
	dot.visible = false;
	panel.add( dot );

	let items = [], hover = - 1, sig = '', screen = null, open = false, check = 0;

	function visibleScreen() {

		if ( overlay.classList.contains( 'hidden' ) ) return null;
		for ( const s of overlay.querySelectorAll( '.screen' ) ) if ( ! s.hidden ) return s;
		return null;

	}

	// Contenu lu dans l'écran HTML : titres, textes, lignes du bilan, boutons.
	function collect( scr ) {

		const out = [];
		const walk = ( el ) => {

			for ( const c of el.children ) {

				if ( c.hidden || c.tagName === 'DETAILS' || c.tagName === 'SCRIPT' ) continue;
				if ( c.tagName === 'BUTTON' ) {

					if ( c.disabled || SKIP.has( c.dataset.act ) ) continue;
					out.push( { kind: 'button', text: c.textContent.trim().replace( /\s+/g, ' ' ), el: c, on: c.getAttribute( 'aria-pressed' ) === 'true', primary: c.classList.contains( 'primary' ) } );

				} else if ( /^H[1-3]$/.test( c.tagName ) ) out.push( { kind: 'title', text: c.textContent.trim() } );
				else if ( c.tagName === 'DT' ) out.push( { kind: 'text', text: c.textContent.trim() + ' : ' + ( c.nextElementSibling ? c.nextElementSibling.textContent.trim() : '' ) } );
				else if ( c.tagName === 'P' || c.tagName === 'LABEL' || c.tagName === 'LEGEND' || c.classList.contains( 'label' ) ) {

					const t = c.textContent.trim();
					if ( t && ! c.querySelector( 'button' ) ) out.push( { kind: 'text', text: t, small: c.classList.contains( 'small' ) } );
					else walk( c );

				} else if ( c.tagName !== 'DD' ) walk( c );

			}

		};

		walk( scr );
		for ( const x of extras( scr.dataset.screen ) ) out.push( x );
		return out;

	}

	function wrap( text, maxW ) {

		const words = text.split( ' ' ), lines = [];
		let line = '';
		for ( const w of words ) {

			const t = line ? line + ' ' + w : w;
			if ( ctx.measureText( t ).width > maxW && line ) { lines.push( line ); line = w; } else line = t;

		}

		if ( line ) lines.push( line );
		return lines;

	}

	// Mise en page ; paint = false : mesure seulement. Renvoie la hauteur utilisée (pixels).
	function layout( k, paint ) {

		const cw = W / k; // largeur de mise en page, avant réduction
		let x = 40, y = 40, rowH = 0;
		const newline = () => { if ( x > 40 ) { y += rowH + 14; x = 40; rowH = 0; } };
		for ( let n = 0; n < items.length; n ++ ) {

			const it = items[ n ];
			if ( it.kind === 'button' ) {

				ctx.font = '600 40px system-ui, sans-serif';
				const w = Math.min( cw - 80, ctx.measureText( it.text ).width + 56 ), h = 84;
				if ( x + w > cw - 40 ) newline();
				it.rect = [ x * k, y * k, w * k, h * k ];
				if ( paint ) {

					const hot = n === hover;
					ctx.fillStyle = hot ? '#ffd86b' : it.on ? '#2c7fa8' : it.primary ? '#1f6f93' : 'rgba(255,255,255,0.1)';
					ctx.fillRect( x, y, w, h );
					ctx.fillStyle = hot ? '#08202c' : '#e8f6ff';
					ctx.textAlign = 'center';
					ctx.fillText( it.text, x + w / 2, y + h / 2, w - 20 );

				}

				x += w + 14; rowH = Math.max( rowH, h );

			} else {

				newline();
				const title = it.kind === 'title';
				ctx.font = title ? '700 58px system-ui, sans-serif' : it.small ? '400 32px system-ui, sans-serif' : '400 36px system-ui, sans-serif';
				ctx.fillStyle = title ? '#ffffff' : '#cfe6f2';
				ctx.textAlign = 'left';
				const lh = title ? 74 : it.small ? 42 : 46;
				for ( const l of wrap( it.text, cw - 80 ) ) { if ( paint ) ctx.fillText( l, 40, y + lh / 2 ); y += lh; }
				y += 6;

			}

		}

		newline();
		return ( y + 26 ) * k;

	}

	let fit = 1;
	function draw() {

		ctx.setTransform( 1, 0, 0, 1, 0, 0 );
		ctx.fillStyle = 'rgba(6, 22, 32, 0.94)';
		ctx.fillRect( 0, 0, W, H );
		ctx.strokeStyle = 'rgba(160, 220, 255, 0.35)';
		ctx.lineWidth = 4;
		ctx.strokeRect( 2, 2, W - 4, H - 4 );
		ctx.textBaseline = 'middle';
		ctx.setTransform( fit, 0, 0, fit, 0, 0 );
		layout( fit, true );
		ctx.setTransform( 1, 0, 0, 1, 0, 0 );
		texture.needsUpdate = true;

	}

	function refresh() {

		items = collect( screen );
		sig = signature();
		// Texte réduit si le contenu dépasse le panneau (bilan détaillé).
		fit = 1;
		for ( let i = 0; i < 6 && layout( fit, false ) > H; i ++ ) fit *= 0.9;
		draw();

	}

	function signature() {

		let s = screen.dataset.screen;
		for ( const b of screen.querySelectorAll( 'button' ) ) s += b.getAttribute( 'aria-pressed' ) === 'true' ? '1' : b.disabled ? 'x' : '0';
		return s + screen.textContent.length;

	}

	// Panneau à 1,3 m devant les yeux, à hauteur de regard un peu basse, face au joueur.
	function place() {

		const cam = engine.camera, rig = engine.playerRig;
		rig.updateMatrixWorld( true );
		cam.getWorldPosition( _o );
		cam.getWorldDirection( _d );
		_d.y = 0;
		if ( _d.lengthSq() < 1e-6 ) _d.set( 0, 0, - 1 );
		_d.normalize();
		_p.copy( _o ).addScaledVector( _d, 1.3 );
		_p.y -= 0.12;
		_inv.copy( rig.matrixWorld ).invert();
		panel.position.copy( _p ).applyMatrix4( _inv );
		panel.updateMatrixWorld( true );
		panel.lookAt( _o.x, _p.y, _o.z ); // cible en coordonnées monde (lookAt tient compte du parent)

	}

	function onSelect() {

		if ( ! open || hover < 0 ) return;
		const it = items[ hover ];
		if ( it.el ) it.el.click(); else if ( it.action ) it.action();
		// L'écran a pu changer : redessiné à l'image suivante.
		sig = '';

	}

	return {
		get open() {

			return open;

		},
		/** Pour les outils : boutons affichés (texte, rectangle en pixels) et panneau. */
		get items() {

			return items;

		},
		panel,
		pixels: { W, H, SIZE },
		start() {

			const xr = engine.renderer.xr;
			for ( let i = 0; i < 2; i ++ ) {

				const c = xr.getController( i );
				const line = new THREE.Line( new THREE.BufferGeometry().setFromPoints( [ new THREE.Vector3(), new THREE.Vector3( 0, 0, - 1 ) ] ), lineMat );
				line.renderOrder = 1002;
				line.frustumCulled = false;
				line.visible = false;
				c.add( line );
				c.addEventListener( 'select', onSelect );
				engine.playerRig.add( c );
				rays.push( { c, line } );

			}

		},
		end() {

			for ( const r of rays ) {

				r.c.removeEventListener( 'select', onSelect );
				r.c.remove( r.line );
				r.line.geometry.dispose();
				r.c.removeFromParent();

			}

			rays.length = 0;
			panel.visible = false;
			open = false;

		},
		update( dt, xrActive ) {

			const scr = xrActive ? visibleScreen() : null;
			if ( ! scr ) {

				if ( open ) { open = false; panel.visible = false; for ( const r of rays ) r.line.visible = false; }
				return;

			}

			if ( ! open || scr !== screen ) { screen = scr; open = true; place(); panel.visible = true; sig = ''; }
			// Contenu changé (bouton coché, bilan rempli) : vérifié 4 fois par seconde.
			check -= dt;
			if ( sig === '' || check <= 0 ) { check = 0.25; if ( sig !== signature() ) refresh(); }

			// Visée : intersection rayon / plan du panneau, en coordonnées du panneau.
			panel.updateMatrixWorld( true );
			_inv.copy( panel.matrixWorld ).invert();
			let best = - 1;
			dot.visible = false;
			for ( const r of rays ) {

				r.line.visible = r.c.visible;
				r.line.scale.z = 3;
				if ( ! r.c.visible ) continue;
				r.c.getWorldPosition( _o ).applyMatrix4( _inv );
				_d.set( 0, 0, - 1 ).transformDirection( r.c.matrixWorld ).transformDirection( _inv );
				if ( Math.abs( _d.z ) < 1e-4 ) continue;
				const k = - _o.z / _d.z;
				if ( k <= 0 ) continue;
				const px = ( _o.x + _d.x * k ) / SIZE * W + W / 2, py = H / 2 - ( _o.y + _d.y * k ) / ( SIZE * H / W ) * H;
				r.line.scale.z = k;
				if ( px < 0 || px > W || py < 0 || py > H ) continue;
				dot.visible = true;
				dot.position.set( _o.x + _d.x * k, _o.y + _d.y * k, 0.002 );
				for ( let i = 0; i < items.length; i ++ ) {

					const b = items[ i ].rect;
					if ( b && px >= b[ 0 ] && px <= b[ 0 ] + b[ 2 ] && py >= b[ 1 ] && py <= b[ 1 ] + b[ 3 ] ) best = i;

				}

			}

			if ( best !== hover ) { hover = best; draw(); }

		}
	};

}
