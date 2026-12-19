// Optique de l'eau, version JavaScript pure (tests et calcul des uniformes).
// Le même modèle est écrit en TSL dans waterMedium.js.
//
// Modèle (par canal c, Beer-Lambert) :
//   lumière reçue par un point à la profondeur z : E(z) = E0 · exp(-Kd·z)
//   trajet point → caméra, distance d            : T(d) = exp(-σ·d), σ = Kd + β
//   couleur vue = couleurÉclairée(z) · T(d) + L∞ · (1 − T(d))
// Donc l'objet est atténué sur « profondeur + distance », comme le demande la spécification ;
// β (diffusion, la turbidité) fixe la visibilité, et L∞ = (β/σ) · E(z) donne la couleur de l'eau.

/** Coefficient de diffusion β (par mètre) déduit de la visibilité horizontale. */
export function scatteringFromVisibility( visibility, absorption ) {

	// Contraste résiduel ≈ 7 % (exp(-2,6)) sur le canal bleu à la distance de visibilité.
	return Math.max( 0.02, 2.6 / visibility - absorption[ 2 ] );

}

/** Paramètres dérivés de la configuration d'eau d'un monde. */
export function waterOptics( water ) {

	const a = water.absorption;
	const beta = scatteringFromVisibility( water.visibility, a );
	const extinction = [ a[ 0 ] + beta, a[ 1 ] + beta, a[ 2 ] + beta ];
	const albedo = [ beta / extinction[ 0 ], beta / extinction[ 1 ], beta / extinction[ 2 ] ];
	return { absorption: a.slice(), beta, extinction, albedo };

}

/** Transmittance exp(-k·d) par canal, écrite dans out. */
export function transmittance( coef, distance, out = [ 0, 0, 0 ] ) {

	out[ 0 ] = Math.exp( - coef[ 0 ] * distance );
	out[ 1 ] = Math.exp( - coef[ 1 ] * distance );
	out[ 2 ] = Math.exp( - coef[ 2 ] * distance );
	return out;

}

/**
 * Couleur perçue d'un objet (albédo, éclairé par le soleil filtré) à une profondeur et une distance.
 * Sert aux tests : vérifie que le rouge disparaît avant le bleu.
 */
export function apparentColor( optics, albedoColor, depth, distance, sunColor = [ 1, 1, 1 ] ) {

	const out = [ 0, 0, 0 ];
	for ( let c = 0; c < 3; c ++ ) {

		const light = sunColor[ c ] * Math.exp( - optics.absorption[ c ] * depth );
		const t = Math.exp( - optics.extinction[ c ] * distance );
		const inscatter = optics.albedo[ c ] * light;
		out[ c ] = albedoColor[ c ] * light * t + inscatter * ( 1 - t );

	}

	return out;

}

/** Demi-angle de la fenêtre de Snell (degrés), indice eau/air. */
export function snellWindowHalfAngle( nWater = 1.333 ) {

	return Math.asin( 1 / nWater ) * 180 / Math.PI;

}
