// Petit serveur statique de développement (sans dépendance). Usage : node tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath( new URL( '..', import.meta.url ) );
const port = Number( process.argv[ 2 ] ) || 8080;
const TYPES = {
	'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png',
	'.jpg': 'image/jpeg', '.webp': 'image/webp', '.ktx2': 'image/ktx2', '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg',
	'.mp3': 'audio/mpeg', '.svg': 'image/svg+xml'
};

export function serve( p = port ) {

	const server = createServer( async ( req, res ) => {

		try {

			let path = decodeURIComponent( new URL( req.url, 'http://x' ).pathname );
			let file = normalize( join( root, path ) );
			if ( ! file.startsWith( root ) ) { res.writeHead( 403 ); res.end(); return; }
			if ( ( await stat( file ) ).isDirectory() ) file = join( file, 'index.html' );
			const body = await readFile( file );
			res.writeHead( 200, { 'Content-Type': TYPES[ extname( file ) ] || 'application/octet-stream', 'Cache-Control': 'no-cache' } );
			res.end( body );

		} catch {

			res.writeHead( 404 ); res.end( 'Introuvable' );

		}

	} );
	return new Promise( ( ok ) => server.listen( p, '127.0.0.1', () => ok( server ) ) );

}

if ( fileURLToPath( import.meta.url ) === process.argv[ 1 ] ) {

	await serve();
	console.log( `Grand Bleu : http://localhost:${port}/` );

}
