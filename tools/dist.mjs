// Prépare le dossier dist/ à déposer sur un hébergement statique (HTTPS) : uniquement les fichiers
// servis au navigateur (index.html, src/, vendor/, assets/ sans _sources/, licences). Aucune
// transformation : les fichiers du dépôt sont ceux du jeu. Vérifie ensuite que chaque import
// relatif de src/ pointe vers un fichier présent dans dist/.
// Usage : node tools/dist.mjs   (pour essayer : python3 -m http.server 8081 -d dist)

import { cp, rm, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath( new URL( '..', import.meta.url ) );
const out = path.join( root, 'dist' );
const KEEP = [ 'index.html', 'src', 'vendor', 'assets', 'CREDITS.md', 'README.md' ];

await rm( out, { recursive: true, force: true } );
await mkdir( out );
for ( const name of KEEP ) {

	await cp( path.join( root, name ), path.join( out, name ), {
		recursive: true,
		filter: ( src ) => ! src.includes( `${path.sep}_sources` ) && ! src.endsWith( '.DS_Store' )
	} );

}

// Hébergeurs qui appliquent Jekyll (GitHub Pages) : servir les fichiers tels quels.
await writeFile( path.join( out, '.nojekyll' ), '' );

// Vérification des imports relatifs (un oubli casserait le jeu en ligne seulement).
async function* files( dir ) {

	for ( const e of await readdir( dir, { withFileTypes: true } ) ) {

		const p = path.join( dir, e.name );
		if ( e.isDirectory() ) yield* files( p );
		else if ( p.endsWith( '.js' ) ) yield p;

	}

}

let missing = 0, count = 0, bytes = 0;
for await ( const f of files( path.join( out, 'src' ) ) ) {

	const text = await readFile( f, 'utf8' );
	for ( const m of text.matchAll( /(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g ) ) {

		count ++;
		try { await stat( path.resolve( path.dirname( f ), m[ 1 ] ) ); } catch { missing ++; console.log( `manquant : ${path.relative( out, f )} → ${m[ 1 ]}` ); }

	}

}

for await ( const f of ( async function* all( d ) { for ( const e of await readdir( d, { withFileTypes: true } ) ) { const p = path.join( d, e.name ); if ( e.isDirectory() ) yield* all( p ); else yield p; } } )( out ) ) bytes += ( await stat( f ) ).size;

console.log( `dist/ : ${( bytes / 1048576 ).toFixed( 1 )} Mo, ${count} imports relatifs vérifiés, ${missing} manquant(s).` );
process.exit( missing ? 1 : 0 );
