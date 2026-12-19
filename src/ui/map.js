// Carte du monde (touche M) : relief vu de dessus, lieux nommés (visités ou non), position et cap
// du plongeur, bateau (mouillage, avec sa distance), lieu le plus proche. Superposition 2D : nage et regard continuent carte ouverte.
// Le fond est calculé une fois au chargement ; le dessus est redessiné 5 fois par seconde,
// seulement quand la carte est ouverte. Repère : x vers la droite, z vers le bas (le large en bas).
// En VR, la carte n'est pas affichée (elle viendra sur l'ordinateur de poignet, phase 3).

const BG = 256;            // résolution du fond (px pour la largeur du monde)
const REDRAW = 0.2;        // s entre deux rafraîchissements

// Couleur du fond selon la profondeur (m) et le sable.
function shade( depth, sand, out ) {

	const t = Math.min( 1, depth / 45 );
	// Peu profond : turquoise clair ; profond : bleu nuit.
	let r = 70 + ( 8 - 70 ) * t, g = 190 + ( 40 - 190 ) * t, b = 200 + ( 90 - 200 ) * t;
	const k = sand * ( 1 - t ); // sable : plus clair et plus chaud, sans seuil (pas de taches)
	r += 55 * k; g += 28 * k; b -= 8 * k;
	out[ 0 ] = r; out[ 1 ] = g; out[ 2 ] = b;

}

export function createMap( world, hf ) {

	const size = world.size;
	const half = size / 2;

	// --- Fond (une fois) ---
	const bg = document.createElement( 'canvas' );
	bg.width = bg.height = BG;
	const bctx = bg.getContext( '2d' );
	const img = bctx.createImageData( BG, BG );
	const c = [ 0, 0, 0 ];
	for ( let j = 0; j < BG; j ++ ) for ( let i = 0; i < BG; i ++ ) {

		const x = ( i + 0.5 ) / BG * size - half, z = ( j + 0.5 ) / BG * size - half;
		const depth = Math.max( 0, - hf.height( x, z ) );
		const sand = ( hf.sandiness( x - 1, z - 1 ) + hf.sandiness( x + 1, z - 1 ) + hf.sandiness( x - 1, z + 1 ) + hf.sandiness( x + 1, z + 1 ) ) / 4;
		shade( depth, sand, c );
		// Courbes de niveau tous les 10 m.
		const line = depth > 1 && ( depth % 10 ) < 0.45 ? 0.78 : 1;
		const o = ( j * BG + i ) * 4;
		img.data[ o ] = c[ 0 ] * line; img.data[ o + 1 ] = c[ 1 ] * line; img.data[ o + 2 ] = c[ 2 ] * line; img.data[ o + 3 ] = 255;

	}

	bctx.putImageData( img, 0, 0 );

	// --- Panneau ---
	const panel = document.createElement( 'div' );
	panel.id = 'map';
	panel.innerHTML = '<div class="map-head"><strong>Carte du récif</strong><span class="map-pos"></span></div>' +
		'<canvas></canvas><div class="map-foot">● lieu visité   ○ à découvrir   ▲ vous   <span class="map-boat">▬</span> bateau   ' +
		'<span class="map-hint">M : fermer</span></div>';
	document.body.appendChild( panel );
	const canvas = panel.querySelector( 'canvas' );
	const pos = panel.querySelector( '.map-pos' );
	const ctx = canvas.getContext( '2d' );
	const PX = 560;
	canvas.width = canvas.height = PX;
	const pois = world.pois || [];
	// Repères écrits en haut (z négatif) et en bas (z positif) de la carte.
	const labels = { top: 'LAGON', bottom: 'LE LARGE', ...world.mapLabels };
	const boat = world.boat || null;
	// Le bateau pointe sa proue (axe local +z, voir src/world/boat.js) selon son cap.
	const boatAngle = boat ? Math.atan2( Math.cos( boat.heading * Math.PI / 180 ), Math.sin( boat.heading * Math.PI / 180 ) ) : 0;
	const toPx = ( v ) => ( v + half ) / size * PX;

	// Tampons réutilisés (pas d'allocation à chaque dessin).
	const dist = new Float32Array( pois.length );
	const order = new Array( pois.length ).fill( 0 );
	const boxes = [];
	ctx.font = '12px system-ui, sans-serif';
	const widths = pois.map( ( p ) => ctx.measureText( p.name ).width );
	ctx.font = '600 12px system-ui, sans-serif';
	// Emprise du nom du bateau (à droite de la coque) : les noms de lieux l'évitent.
	const boatBox = boat ? [ toPx( boat.x ) + 14, toPx( boat.z ) - 8, toPx( boat.x ) + 16 + ctx.measureText( 'Bateau' ).width, toPx( boat.z ) + 8 ] : null;

	let open = false, timer = 0;

	function draw( player, visited ) {

		ctx.imageSmoothingEnabled = true;
		ctx.drawImage( bg, 0, 0, PX, PX );
		ctx.font = '12px system-ui, sans-serif';
		ctx.textBaseline = 'middle';
		// Repères fixes.
		ctx.fillStyle = 'rgba(255,255,255,0.75)';
		ctx.textAlign = 'right';
		ctx.fillText( labels.top, PX - 10, 14 );
		ctx.fillText( labels.bottom, PX - 10, PX - 12 );
		// Lieux : points, puis noms du plus proche au plus lointain ; un nom qui chevaucherait
		// un nom déjà posé (à droite, à gauche, au-dessus, en dessous) est omis (le point reste).
		let near = null, nearD = Infinity;
		for ( let k = 0; k < pois.length; k ++ ) {

			const p = pois[ k ];
			const x = toPx( p.x ), y = toPx( p.z );
			ctx.beginPath();
			ctx.arc( x, y, 4, 0, Math.PI * 2 );
			if ( visited.has( p.id ) ) { ctx.fillStyle = '#ffd27a'; ctx.fill(); } else { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke(); }
			dist[ k ] = Math.hypot( p.x - player.x, p.z - player.z );
			order[ k ] = k;
			if ( dist[ k ] < nearD ) { nearD = dist[ k ]; near = p; }

		}

		order.sort( ( a, b ) => dist[ a ] - dist[ b ] );
		boxes.length = 0;
		ctx.textAlign = 'left';
		for ( let n = 0; n < pois.length; n ++ ) {

			const p = pois[ order[ n ] ];
			const x = toPx( p.x ), y = toPx( p.z );
			const w = widths[ order[ n ] ], h = 14;
			for ( let c = 0; c < 4; c ++ ) {

				const lx = c === 0 ? x + 7 : c === 1 ? x - 7 - w : x - w / 2;
				const ly = c < 2 ? y - h / 2 : c === 2 ? y - 6 - h : y + 6;
				if ( lx < 2 || lx + w > PX - 2 || ly < 24 || ly + h > PX - 34 ) continue;
				let free = ! boat || lx > boatBox[ 2 ] || lx + w < boatBox[ 0 ] || ly > boatBox[ 3 ] || ly + h < boatBox[ 1 ];
				for ( let b = 0; b < boxes.length && free; b += 4 ) {

					free = lx > boxes[ b + 2 ] || lx + w < boxes[ b ] || ly > boxes[ b + 3 ] || ly + h < boxes[ b + 1 ];

				}

				if ( ! free ) continue;
				boxes.push( lx, ly, lx + w, ly + h );
				ctx.fillStyle = visited.has( p.id ) ? 'rgba(255,230,180,0.95)' : 'rgba(255,255,255,0.88)';
				ctx.fillText( p.name, lx, ly + h / 2 );
				break;

			}

		}

		// Bateau : coque blanche orientée selon son cap, nom à côté (prioritaire sur les lieux).
		if ( boat ) {

			const bx = toPx( boat.x ), by = toPx( boat.z );
			ctx.save();
			ctx.translate( bx, by );
			ctx.rotate( boatAngle );
			ctx.beginPath();
			ctx.moveTo( 11, 0 ); ctx.quadraticCurveTo( 5, - 5, - 8, - 4.5 ); ctx.lineTo( - 8, 4.5 ); ctx.quadraticCurveTo( 5, 5, 11, 0 ); ctx.closePath();
			ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#123a52'; ctx.lineWidth = 1.5;
			ctx.fill(); ctx.stroke();
			ctx.restore();
			ctx.font = '600 12px system-ui, sans-serif';
			ctx.textAlign = 'left';
			ctx.fillStyle = '#ffffff';
			ctx.fillText( 'Bateau', boatBox[ 0 ], by );
			ctx.font = '12px system-ui, sans-serif';

		}

		// Plongeur : flèche orientée selon le regard.
		const px = toPx( player.x ), py = toPx( player.z );
		const a = Math.atan2( player.fz, player.fx );
		ctx.save();
		ctx.translate( px, py );
		ctx.rotate( a );
		ctx.beginPath();
		ctx.moveTo( 11, 0 ); ctx.lineTo( - 7, 6 ); ctx.lineTo( - 4, 0 ); ctx.lineTo( - 7, - 6 ); ctx.closePath();
		ctx.fillStyle = '#ff5a4f'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
		ctx.fill(); ctx.stroke();
		ctx.restore();
		// Échelle : 100 m.
		const s = 100 / size * PX;
		ctx.fillStyle = 'rgba(255,255,255,0.85)';
		ctx.fillRect( 12, PX - 28, s, 3 );
		ctx.textAlign = 'left';
		ctx.fillText( '100 m', 12, PX - 16 );

		const depth = Math.max( 0, - player.y ).toFixed( 1 );
		const boatD = boat ? Math.hypot( boat.x - player.x, boat.z - player.z ) : 0;
		pos.textContent = ( near
			? `Profondeur ${depth} m · ${nearD < 18 ? 'vous êtes à' : 'près de'} « ${near.name} »${nearD < 18 ? '' : ` (${Math.round( nearD )} m)`}`
			: `Profondeur ${depth} m` ) + ( boat ? ` · bateau à ${Math.round( boatD )} m` : '' );

	}

	return {
		get open() {

			return open;

		},
		toggle( player, visited ) {

			open = ! open;
			panel.classList.toggle( 'visible', open );
			if ( open ) { draw( player, visited ); timer = 0; }
			return open;

		},
		hide() {

			open = false;
			panel.classList.remove( 'visible' );

		},
		update( dt, player, visited ) {

			if ( ! open ) return;
			timer += dt;
			if ( timer < REDRAW ) return;
			timer = 0;
			draw( player, visited );

		}
	};

}
