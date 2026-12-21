export const VARIABLE_APPROBATION_JURIDIQUE_TIRAGES =
  'SKKUP_LEGAL_RAFFLE_APPROVED';

/** Fail-closed gate for public scratch cards, raffle tickets and draws. */
export function tiragesAutorisesParApprobationJuridique(): boolean {
  return process.env[VARIABLE_APPROBATION_JURIDIQUE_TIRAGES] === 'true';
}
