// Panneau de débogage (?debug=1) : images/s, ms, draw calls, triangles, mémoire, backend.
// Le texte n'est reconstruit que 4 fois par seconde (seule allocation, et seulement en débogage).

export function createDebugPanel( engine, getExtra ) {

	const el = document.createElement( 'pre' );
	el.id = 'debug';
	document.body.appendChild( el );
	let acc = 0, frames = 0, worst = 0, sumMs = 0;
	window.__debugStats = null; // lu par tools/shots.mjs

	return {
		frame( rawMs ) {

			frames ++;
			sumMs += rawMs;
			worst = Math.max( worst, rawMs );
			acc += rawMs;
			if ( acc < 250 ) return;
			const r = engine.renderer;
			const info = r.info;
			const fps = 1000 * frames / acc;
			const mem = info.memory;
			const mb = ( v ) => ( v / 1048576 ).toFixed( 1 );
			const extra = getExtra();
			const stats = {
				fps: Math.round( fps ), ms: +( sumMs / frames ).toFixed( 1 ), worstMs: +worst.toFixed( 1 ),
				drawCalls: info.render.drawCalls, triangles: info.render.triangles,
				geometries: mem.geometries, textures: mem.textures, totalMB: +mb( mem.total || 0 ),
				backend: engine.backendName, ...extra
			};
			window.__debugStats = stats;
			el.textContent =
				`${stats.fps} img/s   ${stats.ms} ms (pire ${stats.worstMs})\n` +
				`draw calls ${stats.drawCalls}   triangles ${( stats.triangles / 1000 ).toFixed( 0 )} k\n` +
				`géométries ${stats.geometries}   textures ${stats.textures}   GPU ≈ ${stats.totalMB} Mo\n` +
				`backend ${stats.backend}   qualité ${extra.quality}   échelle ${extra.scale}\n` +
				`position ${extra.pos}   profondeur ${extra.depth} m\n` +
				`vitesse ${extra.speed} m/s   flottabilité ${extra.buoyancy} N   gilet ${extra.bcd} L` +
				( extra.zones ? `\nzones ${extra.zones}` : '' );
			acc = 0; frames = 0; worst = 0; sumMs = 0;

		}
	};

}
