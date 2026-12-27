/**
 * Identifiants serveur des fichiers légaux fournis le 26 décembre 2026.
 * Le condensat distingue une version exacte d’une éventuelle révision portant
 * la même date. Les chemins publics sont versionnés et ne doivent pas être
 * réutilisés pour un autre contenu.
 */
export const DOCUMENTS_LEGAUX_INSCRIPTION = {
  cgu: {
    version:
      '2026-12-26-095119836b206137e95c3e1f7d776256fe256d410c2a8080fa8d2c91de61701c',
    path: '/conditions-generales/2026-12-26',
  },
  reglement: {
    version:
      '2026-12-26-e6448fd7c57df57b56dc2b9fb7075c9251ecab1cff83553b7a26cfb5e1c575b0',
    path: '/reglement/2026-12-26',
  },
} as const;
