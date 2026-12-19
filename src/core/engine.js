// Moteur : renderer (remplaçable à chaud pour le repli WebXR), scène, caméra, rig du joueur.
// Règle : personne ne garde de référence au renderer, on passe toujours par engine.renderer.

import * as THREE from 'three/webgpu';

function createRenderer( forceWebGL, canvas ) {

	const renderer = new THREE.WebGPURenderer( {
		antialias: true,
		forceWebGL,
		canvas,
		powerPreference: 'high-performance'
	} );
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.toneMappingExposure = 1.0;
	renderer.outputColorSpace = THREE.SRGBColorSpace;
	renderer.xr.enabled = true;
	renderer.xr.setReferenceSpaceType( 'local' );
	return renderer;

}

export class Engine {

	constructor( { container, forceWebGL } ) {

		this.container = container;
		this.renderer = null;
		this.scene = new THREE.Scene();
		this.camera = new THREE.PerspectiveCamera( 72, innerWidth / innerHeight, 0.05, 2000 );
		this.camera.name = 'camera';
		this.playerRig = new THREE.Group();
		this.playerRig.name = 'playerRig';
		this.playerRig.add( this.camera );
		this.scene.add( this.playerRig );
		this.basePixelRatio = Math.min( devicePixelRatio, 1 );
		this.renderScale = 1;
		this.forceWebGL = forceWebGL;
		this._loop = null;
		this.onRendererChange = [];
		addEventListener( 'resize', () => this.resize() );

	}

	async init() {

		this.renderer = createRenderer( this.forceWebGL );
		await this.renderer.init();
		this._attach( this.renderer );
		return this;

	}

	get backendName() {

		const b = this.renderer && this.renderer.backend;
		return b && b.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';

	}

	get isWebGPU() {

		return !! ( this.renderer && this.renderer.backend && this.renderer.backend.isWebGPUBackend );

	}

	_attach( renderer ) {

		renderer.setPixelRatio( this.basePixelRatio * this.renderScale );
		renderer.setSize( innerWidth, innerHeight );
		renderer.domElement.id = 'scene';
		this.container.prepend( renderer.domElement );

	}

	/** Remplace le renderer (repli WebGL pour la VR). L'ancien est détruit. */
	async replaceRenderer( forceWebGL ) {

		const old = this.renderer;
		const next = createRenderer( forceWebGL );
		await next.init();
		next.xr.setFramebufferScaleFactor( old.xr.getFramebufferScaleFactor() );
		if ( this._loop ) old.setAnimationLoop( null );
		old.domElement.remove();
		this.renderer = next;
		this._attach( next );
		if ( this._loop ) await next.setAnimationLoop( this._loop );
		for ( const cb of this.onRendererChange ) cb( next, old );
		old.dispose();
		return next;

	}

	async setAnimationLoop( fn ) {

		this._loop = fn;
		await this.renderer.setAnimationLoop( fn );

	}

	setRenderScale( scale ) {

		this.renderScale = Math.min( 1, Math.max( 0.5, scale ) );
		if ( ! this.renderer.xr.isPresenting ) {

			this.renderer.setPixelRatio( this.basePixelRatio * this.renderScale );

		}

	}

	resize() {

		this.camera.aspect = innerWidth / innerHeight;
		this.camera.updateProjectionMatrix();
		if ( this.renderer && ! this.renderer.xr.isPresenting ) this.renderer.setSize( innerWidth, innerHeight );

	}

}
