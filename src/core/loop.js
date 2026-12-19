// Boucle principale : temps borné, temps de jeu partagé avec les shaders, liste de systèmes.

import { Timer } from 'three/webgpu';
import { uniform } from 'three/tsl';

/** Temps de jeu en secondes, lu par tous les shaders (au lieu du nœud `time` de TSL). */
export const gameTime = uniform( 0 );

export const MAX_DELTA = 0.05;

export class Loop {

	constructor( engine, { freeze = false, frozenTime = 37.5 } = {} ) {

		this.engine = engine;
		this.timer = new Timer();
		this.timer.connect( document );
		this.systems = [];        // objets avec update(dt, t)
		this.freeze = freeze;
		this.time = freeze ? frozenTime : 0;
		this.frameMs = 16.7;      // durée de la dernière image (moyenne glissante)
		this.lastNow = 0;
		this.onFrame = null;      // rappel(dt, msBrute) pour la qualité et le débogage
		gameTime.value = this.time;
		this._tick = this._tick.bind( this );

	}

	add( system ) {

		this.systems.push( system );
		return system;

	}

	start() {

		return this.engine.setAnimationLoop( this._tick );

	}

	_tick( timestamp, frame ) {

		this.timer.update( timestamp );
		const raw = this.timer.getDelta();
		const dt = this.freeze ? 0 : Math.min( raw, MAX_DELTA );
		const now = performance.now();
		const ms = this.lastNow ? now - this.lastNow : 16.7;
		this.lastNow = now;
		this.frameMs += ( ms - this.frameMs ) * 0.05;

		this.time += dt;
		gameTime.value = this.time;

		const systems = this.systems;
		for ( let i = 0; i < systems.length; i ++ ) systems[ i ].update( dt, this.time, frame );

		const { renderer, scene, camera } = this.engine;
		renderer.render( scene, camera );
		if ( this.onFrame ) this.onFrame( dt, ms );

	}

}
