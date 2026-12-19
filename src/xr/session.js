// Bouton « Entrer en VR » minimal, avec repli WebGL.
// r187 : une session XR sur le backend WebGPU exige la feature "webgpu" (XRManager) et
// l'API XRGPUBinding. Sinon on remplace le renderer par un renderer WebGL neuf
// (même principe que examples/jsm/webxr/WebGLXRFallback.js, mais piloté par le moteur).

export function createVRButton( engine, { forceWebGL = false, resolution = null, onBeforeStart, onStart, onEnd, log = console.info } ) {

	const button = document.createElement( 'button' );
	button.id = 'vr-button';
	button.className = 'btn';
	button.textContent = 'Entrer en VR';
	button.hidden = true;
	let session = null;

	if ( ! navigator.xr ) return button;
	navigator.xr.isSessionSupported( 'immersive-vr' ).then( ( ok ) => { button.hidden = ! ok; } ).catch( () => {} );

	async function request( withWebGPU ) {

		const init = { optionalFeatures: [ 'local-floor', 'layers' ] };
		if ( withWebGPU ) init.requiredFeatures = [ 'webgpu' ];
		return navigator.xr.requestSession( 'immersive-vr', init );

	}

	button.addEventListener( 'click', async () => {

		if ( session ) { session.end(); return; }
		button.disabled = true;
		try {

			const gpuXR = engine.isWebGPU && typeof globalThis.XRGPUBinding !== 'undefined' && ! forceWebGL;
			if ( engine.isWebGPU && ! gpuXR ) {

				log( 'VR : WebGPU indisponible en WebXR ici, bascule vers un renderer WebGL.' );
				await engine.replaceRenderer( true );

			}

			try {

				session = await request( gpuXR );

			} catch ( err ) {

				if ( ! gpuXR ) throw err;
				log( 'VR : la session WebGPU a été refusée (' + err.message + '), nouvel essai en WebGL.' );
				await engine.replaceRenderer( true );
				session = await request( false );

			}

			engine.renderer.xr.setFoveation( 1 );
			if ( resolution ) engine.renderer.xr.setFramebufferScaleFactor( resolution() );
			// Manettes à créer avant la session, sinon leur connexion n'est pas annoncée.
			if ( onBeforeStart ) onBeforeStart();
			await engine.renderer.xr.setSession( session );
			log( 'VR : session démarrée, backend ' + engine.backendName );
			button.textContent = 'Quitter la VR';
			session.addEventListener( 'end', () => {

				session = null;
				button.textContent = 'Entrer en VR';
				if ( onEnd ) onEnd();

			} );
			if ( onStart ) onStart( session );

		} catch ( err ) {

			console.error( 'VR : impossible de démarrer la session', err );
			button.textContent = 'VR indisponible';

		} finally {

			button.disabled = false;

		}

	} );

	return button;

}
