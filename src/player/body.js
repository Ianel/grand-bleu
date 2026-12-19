// Corps du plongeur : avant-bras et mains (néoprène et gants, ou peau nue), lampe dans la main
// droite, ordinateur au poignet gauche, torse, jambes et palmes qui battent, bord du masque.
// Bras et masque suivent la tête (enfants de la caméra) ; torse et palmes suivent le corps.
// Tab : le bras gauche amène l'ordinateur devant les yeux (gros plan).

import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const NEOPRENE = 0x16191c, GLOVE = 0x0d0f11, SKIN = 0xc8946e, FIN = 0x1b5f8a;

function capsule( r, len, from, to ) {

	const g = new THREE.CapsuleGeometry( r, len, 4, 10 );
	// Orienter l'axe y du capsule de « from » vers « to ».
	const a = new THREE.Vector3( ...from ), b = new THREE.Vector3( ...to );
	const dir = b.clone().sub( a ).normalize();
	g.applyQuaternion( new THREE.Quaternion().setFromUnitVectors( new THREE.Vector3( 0, 1, 0 ), dir ) );
	g.translate( ( a.x + b.x ) / 2, ( a.y + b.y ) / 2, ( a.z + b.z ) / 2 );
	return g;

}

/** Main en repère local : paume vers le bas, doigts vers -z. side : -1 gauche, +1 droite. */
function handGeometry( side, closed ) {

	const parts = [];
	const palm = new THREE.BoxGeometry( 0.075, 0.025, 0.085, 2, 1, 2 );
	parts.push( palm );
	for ( let i = 0; i < 4; i ++ ) {

		const x = ( i - 1.5 ) * 0.019;
		const len = [ 0.065, 0.075, 0.07, 0.055 ][ i ];
		const curl = closed ? 0.04 : 0.008;
		parts.push( capsule( 0.0085, len - 0.017, [ x, 0, - 0.04 ], [ x, - curl, - 0.04 - len ] ) );

	}

	parts.push( capsule( 0.0095, 0.03, [ - side * 0.035, - 0.004, - 0.01 ], [ - side * 0.055, - 0.02, - 0.055 ] ) );
	const g = mergeGeometries( parts.map( ( p ) => p.index ? p.toNonIndexed() : p ) );
	g.computeVertexNormals();
	return g;

}

/** Pose : doigts (local -z) vers `fingers`, dos de la main (local +y) vers `back`. */
function makePose( p, fingers, back ) {

	const f = new THREE.Vector3( ...fingers ).normalize();
	const up = new THREE.Vector3( ...back );
	up.addScaledVector( f, - up.dot( f ) ).normalize();
	const z = f.clone().negate();
	const x = new THREE.Vector3().crossVectors( up, z );
	const m = new THREE.Matrix4().makeBasis( x, up, z );
	return { p: new THREE.Vector3( ...p ), q: new THREE.Quaternion().setFromRotationMatrix( m ) };

}

export function createBody( { camera, rig } ) {

	const mats = {
		sleeve: new THREE.MeshStandardNodeMaterial( { color: NEOPRENE, roughness: 0.85 } ),
		hand: new THREE.MeshStandardNodeMaterial( { color: GLOVE, roughness: 0.8 } ),
		fin: new THREE.MeshStandardNodeMaterial( { color: FIN, roughness: 0.55, side: THREE.DoubleSide } ),
		torch: new THREE.MeshStandardNodeMaterial( { color: 0x2a2d31, roughness: 0.4, metalness: 0.6 } )
	};

	// --- Bras (enfants de la caméra) ---
	const arms = new THREE.Group();
	arms.name = 'arms';
	camera.add( arms );
	function arm( side ) {

		const g = new THREE.Group();
		const fore = new THREE.Mesh( capsule( 0.038, 0.24, [ 0, 0, 0.27 ], [ 0, 0, 0 ] ), mats.sleeve );
		const hand = new THREE.Mesh( handGeometry( side, side > 0 ), mats.hand );
		hand.position.set( 0, - 0.005, - 0.06 );
		g.add( fore, hand );
		arms.add( g );
		return g;

	}

	const left = arm( - 1 ), right = arm( 1 );
	// Lampe tenue dans la main droite, dans l'axe du regard.
	const torch = new THREE.Mesh( capsule( 0.022, 0.14, [ 0, 0, 0 ], [ 0, 0, - 0.17 ] ), mats.torch );
	torch.position.set( 0, - 0.03, - 0.05 );
	right.add( torch );
	// Poses (repère de la caméra) : position du poignet, direction des doigts, normale du dos de
	// la main (où est l'ordinateur). Repos : bas de l'écran, doigts vers l'avant ; gros plan :
	// avant-bras en travers du champ, écran face aux yeux.
	const REST_L = makePose( [ - 0.19, - 0.27, - 0.42 ], [ 0.2, - 0.12, - 1 ], [ 0.05, 1, 0.1 ] );
	const CLOSE_L = makePose( [ - 0.05, - 0.085, - 0.3 ], [ 1, 0.1, - 0.15 ], [ 0, 0.25, 1 ] );
	const REST_R = makePose( [ 0.2, - 0.27, - 0.44 ], [ - 0.15, - 0.1, - 1 ], [ - 0.05, 1, 0.1 ] );

	// --- Torse, jambes, palmes (enfants du rig : suivent le cap, à moitié le tangage) ---
	const body = new THREE.Group();
	body.name = 'body';
	rig.add( body );
	const torso = new THREE.Mesh( capsule( 0.17, 0.5, [ 0, - 0.32, 0.08 ], [ 0, - 0.36, 0.78 ] ), mats.sleeve );
	body.add( torso );
	const legs = [];
	for ( const side of [ - 1, 1 ] ) {

		const hip = new THREE.Group();
		hip.position.set( side * 0.1, - 0.36, 0.92 );
		const thigh = new THREE.Mesh( capsule( 0.075, 0.42, [ 0, 0, 0 ], [ 0, - 0.04, 0.5 ] ), mats.sleeve );
		const knee = new THREE.Group();
		knee.position.set( 0, - 0.04, 0.5 );
		const shin = new THREE.Mesh( capsule( 0.055, 0.4, [ 0, 0, 0 ], [ 0, 0, 0.46 ] ), mats.sleeve );
		const blade = new THREE.Mesh( new THREE.PlaneGeometry( 0.2, 0.55 ), mats.fin );
		blade.rotation.x = - Math.PI / 2;
		blade.position.set( 0, - 0.02, 0.76 );
		knee.add( shin, blade );
		hip.add( thigh, knee );
		body.add( hip );
		legs.push( { hip, knee, phase: side > 0 ? 0 : Math.PI } );

	}

	// --- Bord du masque : cadre sombre aux coins du champ de vision ---
	const maskGeo = new THREE.RingGeometry( 0.057, 0.16, 64, 1 );
	maskGeo.scale( 1.75, 1, 1 );
	const maskMat = new THREE.MeshBasicNodeMaterial( { color: 0x05080a, transparent: true, opacity: 0.7, depthTest: false, depthWrite: false } );
	maskMat.fog = false;
	const mask = new THREE.Mesh( maskGeo, maskMat );
	mask.position.z = - 0.06;
	mask.renderOrder = 999;
	mask.frustumCulled = false;
	camera.add( mask );

	for ( const o of [ arms, body ] ) o.traverse( ( m ) => { if ( m.isMesh ) m.frustumCulled = false; } );

	let close = 0, kick = 0, t = 0, shown = true;
	// VR : bras accrochés aux manettes (null = bras de la caméra, poses calculées).
	const attached = [ null, null ];
	// Gant sur la poignée de la manette : paume vers l'intérieur, dos de la main vers l'extérieur
	// (l'ordinateur du poignet gauche se lit en tournant le poignet, comme une montre).
	const GRIP_Q = [ new THREE.Quaternion().setFromAxisAngle( new THREE.Vector3( 0, 0, 1 ), Math.PI / 2 ),
		new THREE.Quaternion().setFromAxisAngle( new THREE.Vector3( 0, 0, 1 ), - Math.PI / 2 ) ];

	function pose( g, A, B, k, bob ) {

		g.position.lerpVectors( A.p, B.p, k );
		g.position.y += bob;
		g.quaternion.slerpQuaternions( A.q, B.q, k );

	}

	return {
		left,
		/** Combinaison : néoprène et gants, ou bras et mains nus. */
		setWetsuit( on ) {

			mats.sleeve.color.setHex( on ? NEOPRENE : SKIN );
			mats.hand.color.setHex( on ? GLOVE : SKIN );

		},
		/** VR : accroche le bras d'un côté (0 gauche, 1 droite) à la poignée d'une manette. */
		attachHand( side, grip ) {

			const g = side ? right : left;
			grip.add( g );
			g.position.set( 0, 0, 0.05 );
			g.quaternion.copy( GRIP_Q[ side ] );
			attached[ side ] = grip;

		},
		/** Fin de la VR : les bras reviennent à la caméra. */
		detachHands() {

			for ( const g of [ left, right ] ) arms.add( g );
			attached[ 0 ] = attached[ 1 ] = null;

		},
		setVisible( v ) {

			arms.visible = v; body.visible = v; shown = v;

		},
		/** wantClose : gros plan de l'ordinateur ; speed (m/s) : battement des palmes. */
		update( dt, wantClose, speed, pitch, xr ) {

			t += dt;
			close += ( ( wantClose ? 1 : 0 ) - close ) * Math.min( 1, dt * 6 );
			const k = close * close * ( 3 - 2 * close );
			const bob = Math.sin( t * 1.3 ) * 0.006;
			if ( ! attached[ 0 ] ) pose( left, REST_L, CLOSE_L, k, bob );
			if ( ! attached[ 1 ] ) pose( right, REST_R, REST_R, 0, - bob );
			// En VR, un bras sans manette (pas encore connectée) reste caché.
			left.visible = ! xr || !! attached[ 0 ];
			right.visible = ! xr || !! attached[ 1 ];
			// Cadre du masque : pas en VR (si près des yeux, chaque œil le voit décalé : inconfortable).
			mask.visible = shown && ! xr;
			// Le corps suit à moitié le tangage du regard (nage en piqué, remontée).
			body.rotation.x = pitch * 0.55;
			kick += dt * ( 1.2 + speed * 3.2 );
			const amp = 0.05 + Math.min( 1, speed / 1.2 ) * 0.3;
			for ( const L of legs ) {

				const s = Math.sin( kick + L.phase );
				L.hip.rotation.x = s * amp;
				L.knee.rotation.x = Math.max( 0, - s ) * amp * 0.8;

			}

		}
	};

}
