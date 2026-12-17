/**
 * Personalised-ads checkbox on the signup Country step (shown only for
 * EU/EEA/UK/Swiss countries).
 *
 *   true  → optional: users can continue without ticking it (default)
 *   false → mandatory: Continue is blocked until it is ticked
 *
 * WARNING: keep this `true`. Under GDPR, consent required to sign up is not
 * "freely given" and counts as no consent, so `false` would not make sending
 * hashed emails to ad partners lawful for EU users.
 */
export const PERSONALISED_ADS_CHECKBOX_OPTIONAL = true;
