/**
 * Devise d’affichage et taux de change.
 *
 * Tous les montants sont stockés en dollars américains (devise de référence des barèmes et des budgets).
 * L’affichage suit la devise choisie par l’utilisateur (USD ou CDF) ; la conversion utilise le taux CDF/USD
 * fixé par la DGA Finances dans Paramètres. Ce module garde la valeur courante pour les fonctions de formatage
 * (src/lib/format.ts) ; le store la met à jour à chaque changement.
 */
export type Devise = "USD" | "CDF"

export const DEVISES: Record<Devise, { label: string; court: string; symbole: string }> = {
  USD: { label: "Dollar américain", court: "USD", symbole: "$US" },
  CDF: { label: "Franc congolais", court: "CDF", symbole: "CDF" },
}

/** Taux initial de démonstration : 1 USD = 2 850 CDF. */
export const TAUX_CDF_DEFAUT = 2850

let courant: { devise: Devise; taux: number } = { devise: "USD", taux: TAUX_CDF_DEFAUT }

export const deviseCourante = () => courant

export function appliquerDevise(devise: Devise, taux: number) {
  courant = { devise, taux: taux > 0 ? taux : TAUX_CDF_DEFAUT }
}
