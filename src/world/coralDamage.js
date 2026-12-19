// Corail abîmé : quand le plongeur heurte un corail vivant, la colonie touchée pâlit (casse,
// tissu arraché). Le dégât est gardé (position arrondie) et réappliqué si la zone est
// reconstruite. Les rochers et les formes de roche ne sont pas du corail : pas de dégât.

const LIVING = new Set( [ 'branching', 'table', 'massive', 'sponge', 'leather', 'clam', 'tube' ] );
const BLEACH = [ 0.82, 0.8, 0.74 ];

export function createCoralDamage( zones ) {

	const damaged = new Set();
	const key = ( type, x, z ) => `${type}:${Math.round( x * 10 )}:${Math.round( z * 10 )}`;

	function bleach( mesh, i ) {

		const c = mesh.instanceColor.array;
		for ( let k = 0; k < 3; k ++ ) c[ i * 3 + k ] = c[ i * 3 + k ] * 0.35 + BLEACH[ k ] * 0.65;
		mesh.instanceColor.needsUpdate = true;

	}

	return {
		get count() {

			return damaged.size;

		},
		/**
		 * Contact en (x, y, z) : abîme la colonie vivante la plus proche (à moins de 1,5 m).
		 * Retourne son type (ou null si ce n'est pas du corail vivant) et si elle était intacte.
		 */
		touch( x, y, z, out ) {

			let best = null, bestI = - 1, bestD = 1.5 * 1.5, bestType = null;
			zones.forEachBuilt( ( zone ) => {

				if ( ! zone.flora ) return;
				for ( const mesh of zone.flora ) {

					const r = mesh.userData.rect;
					if ( x < r.x0 - 2 || x > r.x0 + r.size + 2 || z < r.z0 - 2 || z > r.z0 + r.size + 2 ) continue;
					const type = mesh.name.slice( 6 ); // « flora.type »
					const m = mesh.instanceMatrix.array;
					for ( let i = 0; i < mesh.count; i ++ ) {

						const dx = m[ i * 16 + 12 ] - x, dy = m[ i * 16 + 13 ] - y, dz = m[ i * 16 + 14 ] - z;
						const d = dx * dx + dy * dy * 0.5 + dz * dz;
						if ( d < bestD ) { bestD = d; best = mesh; bestI = i; bestType = type; }

					}

				}

			} );
			out.type = null; out.fresh = false;
			if ( ! best || ! LIVING.has( bestType ) ) return out;
			const m = best.instanceMatrix.array;
			const k = key( bestType, m[ bestI * 16 + 12 ], m[ bestI * 16 + 14 ] );
			out.type = bestType;
			if ( ! damaged.has( k ) ) { damaged.add( k ); bleach( best, bestI ); out.fresh = true; }
			return out;

		},
		/** Zone (re)construite : réapplique les dégâts connus. */
		reapply( zone ) {

			if ( ! damaged.size || ! zone.flora ) return;
			for ( const mesh of zone.flora ) {

				const type = mesh.name.slice( 6 );
				if ( ! LIVING.has( type ) ) continue;
				const m = mesh.instanceMatrix.array;
				for ( let i = 0; i < mesh.count; i ++ ) if ( damaged.has( key( type, m[ i * 16 + 12 ], m[ i * 16 + 14 ] ) ) ) bleach( mesh, i );

			}

		}
	};

}
