import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSettings, sanitizeSettings, effectiveBindings, bindKey, keyLabel, loadSettings, saveSettings } from '../src/core/settings.js';
import { DEFAULT_BINDINGS } from '../src/core/input.js';

test( 'réglages : valeurs invalides ramenées aux valeurs par défaut ou bornées', () => {

	const s = sanitizeSettings( { quality: 'ultra', sensitivity: 99, invertY: 'oui', fov: 10, volume: { master: - 1, ambience: 'x' }, textSize: 2, vrTurn: 'spin', bindings: { forward: 'KeyZ', lamp: [ 'KeyG' ], bidon: [ 'KeyX' ] } } );
	assert.equal( s.quality, 'auto' );
	assert.equal( s.sensitivity, 3 );
	assert.equal( s.invertY, false );
	assert.equal( s.fov, 55 );
	assert.equal( s.volume.master, 0 );
	assert.equal( s.volume.ambience, 1 );
	assert.equal( s.textSize, 1 );
	assert.equal( s.vrTurn, 'snap' );
	assert.equal( sanitizeSettings( { vrVignette: 7, vrSwim: 'nage' } ).vrVignette, 1 );
	assert.equal( sanitizeSettings( { vrSwim: 'nage' } ).vrSwim, 'both' );
	assert.deepEqual( s.bindings, { lamp: [ 'KeyG' ] } );
	assert.deepEqual( sanitizeSettings( 'n\'importe quoi' ), defaultSettings() );

} );

test( 'réglages : la préférence système « mouvements réduits » sert de défaut', () => {

	assert.equal( sanitizeSettings( {}, defaultSettings( { reduceMotion: true } ) ).reduceMotion, true );
	assert.equal( sanitizeSettings( { reduceMotion: false }, defaultSettings( { reduceMotion: true } ) ).reduceMotion, false );

} );

test( 'touches : une touche réaffectée quitte son ancienne action, les secondaires restent', () => {

	let s = defaultSettings();
	assert.deepEqual( effectiveBindings( s ), DEFAULT_BINDINGS );
	s = { ...s, bindings: bindKey( s, 'lamp', 'KeyW' ) };
	const b = effectiveBindings( s );
	assert.deepEqual( b.lamp, [ 'KeyW' ] );
	assert.deepEqual( b.forward, [ 'ArrowUp' ], 'Z/W retiré d\'« avancer », la flèche reste' );
	s = { ...s, bindings: bindKey( s, 'forward', 'KeyI' ) };
	assert.deepEqual( effectiveBindings( s ).forward, [ 'KeyI' ] );
	assert.deepEqual( effectiveBindings( s ).lamp, [ 'KeyW' ] );
	const used = Object.values( effectiveBindings( s ) ).flat();
	assert.equal( used.length, new Set( used ).size, 'aucune touche en double' );

} );

test( 'touches : libellés lisibles', () => {

	assert.equal( keyLabel( 'KeyW' ), 'W' );
	assert.equal( keyLabel( 'Space' ), 'Espace' );
	assert.equal( keyLabel( 'key:m' ), 'M' );
	assert.equal( keyLabel( 'ArrowUp' ), '↑' );

} );

test( 'réglages : aller-retour par le stockage, stockage corrompu toléré', () => {

	const store = new Map();
	const storage = { getItem: ( k ) => store.get( k ) ?? null, setItem: ( k, v ) => store.set( k, v ) };
	const s = { ...defaultSettings(), fov: 80, invertY: true };
	saveSettings( storage, s );
	assert.deepEqual( loadSettings( storage ), s );
	store.set( 'grandbleu.settings', '{pas du json' );
	assert.deepEqual( loadSettings( storage ), defaultSettings() );

} );

test( 'touches : libellé selon la disposition du clavier (AZERTY)', () => {

	const azerty = new Map( [ [ 'KeyW', 'z' ], [ 'KeyQ', 'a' ], [ 'Digit1', '&' ] ] );
	assert.equal( keyLabel( 'KeyW', azerty ), 'Z' );
	assert.equal( keyLabel( 'KeyQ', azerty ), 'A' );
	assert.equal( keyLabel( 'Space', azerty ), 'Espace' );

} );
