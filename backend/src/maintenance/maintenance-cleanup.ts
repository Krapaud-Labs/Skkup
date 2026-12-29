import { RaffleStatus, type PrismaClient } from '../../generated/prisma/client';
import type { TransactionalMailPort } from '../mail/transactional-mail.port';
import { ajouterMoisCalendairesUTC } from '../common/date-retention';

/**
 * Les états OAuth et les codes d'appariement ne servent plus après leur
 * expiration. Une courte rétention permet de conserver un minimum de trace
 * opérationnelle sans garder indéfiniment des secrets dérivés.
 */
export const RETENTION_ETATS_TEMPORAIRES_MS = 24 * 60 * 60 * 1000;
/** Rétention bornée des sessions expirées/révoquées pour faciliter le cleanup. */
export const RETENTION_SESSIONS_AUTH_MS = 7 * 24 * 60 * 60 * 1000;
export const LIMITE_PURGE_SESSIONS_AUTH = 500;
export const RETENTION_JETONS_EMAIL_MS = 24 * 60 * 60 * 1000;
export const RETENTION_APPARIEMENTS_MS = 7 * 24 * 60 * 60 * 1000;
export const RETENTION_SESSIONS_VISIONNAGE_MS = 90 * 24 * 60 * 60 * 1000;
export const RETENTION_SIGNAUX_FRAUDE_MS = 365 * 24 * 60 * 60 * 1000;
export const RETENTION_TICKETS_NON_GAGNANTS_MS = 90 * 24 * 60 * 60 * 1000;
export const LIMITE_PURGE_DONNEES_METIER = 500;
export const DELAI_INACTIVITE_COMPTE_MOIS = 24;
export const DELAI_PREAVIS_INACTIVITE_JOURS = 30;
export const RETENTION_LEDGER_APRES_CLOTURE_MOIS = 12;
export const RETENTION_GAGNANT_APRES_REMISE_MS = 365 * 24 * 60 * 60 * 1000;
export const RETENTION_MANIFESTE_TIRAGE_MS = 365 * 24 * 60 * 60 * 1000;
export const RETENTION_ACHAT_APRES_CLOTURE_MOIS = 12;
export const RETENTION_CONTENT_AUDIT_MS = 365 * 24 * 60 * 60 * 1000;
export const RETENTION_CONTENT_VERSION_MS = 365 * 24 * 60 * 60 * 1000;

function reculerMois(date: Date, mois: number): Date {
  const resultat = new Date(date);
  const jour = resultat.getUTCDate();
  resultat.setUTCDate(1);
  resultat.setUTCMonth(resultat.getUTCMonth() - mois);
  const dernierJour = new Date(
    Date.UTC(
      resultat.getUTCFullYear(),
      resultat.getUTCMonth() + 1,
      0,
      resultat.getUTCHours(),
      resultat.getUTCMinutes(),
      resultat.getUTCSeconds(),
      resultat.getUTCMilliseconds(),
    ),
  ).getUTCDate();
  resultat.setUTCDate(Math.min(jour, dernierJour));
  return resultat;
}

/** Une session sans heartbeat depuis ce délai est considérée comme abandonnée. */
export const INACTIVITE_SESSION_MS = 10 * 60 * 1000;

const CLE_VERROU_MAINTENANCE = 'skuup-maintenance-cleanup';

export type ResultatNettoyage = {
  ignore: boolean;
  raison?: 'execution_concurrente';
  oauthStatesSupprimes: number;
  codesAppariementSupprimes: number;
  sessionsCloturees: number;
  sessionsAuthSupprimees: number;
  sessionsVisionnageSupprimees: number;
  signauxFraudeSupprimes: number;
  ticketsNonGagnantsSupprimes: number;
  contentAuditEventsSupprimes: number;
  contentVersionsSupprimees: number;
  annoncesArchiveesSupprimees: number;
  sponsorsSupprimes: number;
  auditsTirageAnonymises: number;
  gagnantsAnonymises: number;
  participantsTirageSupprimes: number;
  grainesServeurSupprimees: number;
  achatsExpires: number;
  dryRun: boolean;
  jetonsEmailSupprimes: number;
  appareilsExtensionSupprimes: number;
  avertissementsInactiviteEnvoyes: number;
  avertissementsInactiviteEnAttente: number;
  comptesAnonymises: number;
  ledgerPointsExpiresPlanifies: number;
  ledgerPointsSupprimes: number;
};

/**
 * Nettoie les états temporaires et clôt les sessions abandonnées.
 *
 * Le verrou advisory PostgreSQL rend l'exécution idempotente et sûre avec
 * plusieurs workers : une seule transaction modifie ces données à la fois.
 */
export async function nettoyerEtatsTemporaires(
  prisma: PrismaClient,
  maintenant = new Date(),
  options: { dryRun?: boolean; mail?: TransactionalMailPort | null } = {},
): Promise<ResultatNettoyage> {
  const dryRun = options.dryRun ?? false;
  const retention = new Date(
    maintenant.getTime() - RETENTION_ETATS_TEMPORAIRES_MS,
  );
  const seuilInactivite = new Date(
    maintenant.getTime() - INACTIVITE_SESSION_MS,
  );
  const retentionSessionsAuth = new Date(
    maintenant.getTime() - RETENTION_SESSIONS_AUTH_MS,
  );
  const retentionAppariements = new Date(
    maintenant.getTime() - RETENTION_APPARIEMENTS_MS,
  );
  const retentionVisionnage = new Date(
    maintenant.getTime() - RETENTION_SESSIONS_VISIONNAGE_MS,
  );
  const seuilRemiseGagnant = new Date(
    maintenant.getTime() - RETENTION_GAGNANT_APRES_REMISE_MS,
  );
  const echeanceAchats = new Date(
    ajouterMoisCalendairesUTC(
      maintenant,
      -RETENTION_ACHAT_APRES_CLOTURE_MOIS,
    ).getTime(),
  );
  const retentionFraude = new Date(
    maintenant.getTime() - RETENTION_SIGNAUX_FRAUDE_MS,
  );
  const retentionTickets = new Date(
    maintenant.getTime() - RETENTION_TICKETS_NON_GAGNANTS_MS,
  );
  const retentionContentAudit = new Date(
    maintenant.getTime() - RETENTION_CONTENT_AUDIT_MS,
  );
  const retentionContentVersion = new Date(
    maintenant.getTime() - RETENTION_CONTENT_VERSION_MS,
  );
  const retentionAnnonceArchivee = new Date(
    maintenant.getTime() - RETENTION_CONTENT_VERSION_MS,
  );
  const retentionSponsor = new Date(
    maintenant.getTime() - RETENTION_CONTENT_VERSION_MS,
  );
  const retentionAuditTirage = new Date(
    maintenant.getTime() - RETENTION_MANIFESTE_TIRAGE_MS,
  );
  const echeanceCompte = reculerMois(maintenant, DELAI_INACTIVITE_COMPTE_MOIS);
  const seuilPreavis = new Date(
    echeanceCompte.getTime() -
      DELAI_PREAVIS_INACTIVITE_JOURS * 24 * 60 * 60 * 1000,
  );
  const datePreavisEchu = new Date(
    maintenant.getTime() - DELAI_PREAVIS_INACTIVITE_JOURS * 24 * 60 * 60 * 1000,
  );

  return prisma.$transaction(async (tx) => {
    const verrou = await tx.$queryRaw<Array<{ acquired: boolean }>>`
      SELECT pg_try_advisory_xact_lock(hashtextextended(${CLE_VERROU_MAINTENANCE}, 0)) AS acquired
    `;
    if (!verrou[0]?.acquired) {
      return {
        ignore: true,
        raison: 'execution_concurrente' as const,
        oauthStatesSupprimes: 0,
        codesAppariementSupprimes: 0,
        sessionsCloturees: 0,
        sessionsAuthSupprimees: 0,
        sessionsVisionnageSupprimees: 0,
        signauxFraudeSupprimes: 0,
        ticketsNonGagnantsSupprimes: 0,
        contentAuditEventsSupprimes: 0,
        contentVersionsSupprimees: 0,
        annoncesArchiveesSupprimees: 0,
        sponsorsSupprimes: 0,
        auditsTirageAnonymises: 0,
        gagnantsAnonymises: 0,
        participantsTirageSupprimes: 0,
        grainesServeurSupprimees: 0,
        achatsExpires: 0,
        dryRun,
        jetonsEmailSupprimes: 0,
        appareilsExtensionSupprimes: 0,
        avertissementsInactiviteEnvoyes: 0,
        avertissementsInactiviteEnAttente: 0,
        comptesAnonymises: 0,
        ledgerPointsExpiresPlanifies: 0,
        ledgerPointsSupprimes: 0,
      };
    }

    const oauthStateWhere = {
      OR: [{ expiresAt: { lt: retention } }, { consumedAt: { lt: retention } }],
    };
    const pairingWhere = {
      OR: [{ expireAt: { lt: retention } }, { consommeAt: { lt: retention } }],
    };
    const inactiveWhere = {
      statut: 'EN_COURS',
      dernierHeartbeatAt: { lt: seuilInactivite },
    } as const;
    const closeData = {
      statut: 'TERMINEE',
      dernierHeartbeatAt: maintenant,
    } as const;
    const candidatesSessionsAuth = await tx.authSession.findMany({
      where: {
        OR: [
          { expiresAt: { lt: retentionSessionsAuth } },
          { revokedAt: { lt: retentionSessionsAuth } },
        ],
      },
      orderBy: { expiresAt: 'asc' },
      take: LIMITE_PURGE_SESSIONS_AUTH,
      select: { id: true },
    });
    const sessionsAuthWhere = {
      id: { in: candidatesSessionsAuth.map(({ id }) => id) },
    };
    const emailTokensWhere = {
      OR: [{ expiresAt: { lt: retention } }, { consumedAt: { lt: retention } }],
    };
    const pairingsWhere = {
      OR: [
        { expireAt: { lt: retentionAppariements } },
        { revoqueAt: { lt: retentionAppariements } },
      ],
    };
    const emailTokensPrisma = tx as typeof tx & {
      emailVerificationToken: {
        deleteMany: (args: {
          where: typeof emailTokensWhere;
        }) => Promise<{ count: number }>;
        count: (args: { where: typeof emailTokensWhere }) => Promise<number>;
      };
      emailChangeToken: {
        deleteMany: (args: {
          where: typeof emailTokensWhere;
        }) => Promise<{ count: number }>;
        count: (args: { where: typeof emailTokensWhere }) => Promise<number>;
      };
      passwordResetToken: {
        deleteMany: (args: {
          where: typeof emailTokensWhere;
        }) => Promise<{ count: number }>;
        count: (args: { where: typeof emailTokensWhere }) => Promise<number>;
      };
      extensionPairing: {
        deleteMany: (args: {
          where: typeof pairingsWhere;
        }) => Promise<{ count: number }>;
        count: (args: { where: typeof pairingsWhere }) => Promise<number>;
      };
    };
    const candidatesWatchSessions = await tx.watchSession.findMany({
      where: {
        statut: { not: 'EN_COURS' },
        dernierHeartbeatAt: { lt: retentionVisionnage },
        fraudFlags: { none: { statut: 'OUVERTE' } },
      },
      orderBy: { dernierHeartbeatAt: 'asc' },
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { id: true },
    });
    const watchSessionIds = candidatesWatchSessions.map(({ id }) => id);
    const watchWhere = { id: { in: watchSessionIds } };
    const fraudWhere = {
      statut: { not: 'OUVERTE' as const },
      examineeAt: { lt: retentionFraude },
    };
    const contentAuditWhere = {
      createdAt: { lte: retentionContentAudit },
      OR: [{ legalHoldUntil: null }, { legalHoldUntil: { lte: maintenant } }],
    };
    const contentAuditEvents = await tx.contentAuditEvent.findMany({
      where: contentAuditWhere,
      orderBy: { createdAt: 'asc' },
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { id: true },
    });
    const contentAuditIds = contentAuditEvents.map(({ id }) => id);
    const oldContentVersions = await tx.contentVersion.findMany({
      where: {
        supersededAt: { lte: retentionContentVersion },
        OR: [{ legalHoldUntil: null }, { legalHoldUntil: { lte: maintenant } }],
      },
      orderBy: { supersededAt: 'asc' },
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { id: true, contentId: true, version: true },
    });
    const activeContentVersions = oldContentVersions.length
      ? await tx.managedContent.findMany({
          where: {
            id: { in: oldContentVersions.map(({ contentId }) => contentId) },
          },
          select: { id: true, version: true },
        })
      : [];
    const currentVersionByContent = new Map(
      activeContentVersions.map(({ id, version }) => [id, version]),
    );
    const contentVersionIds = oldContentVersions
      .filter(
        ({ contentId, version }) =>
          currentVersionByContent.get(contentId) !== version,
      )
      .map(({ id }) => id);
    const annoncesArchivees = await tx.announcement.findMany({
      where: {
        status: 'ARCHIVED',
        archivedAt: { lte: retentionAnnonceArchivee },
      },
      orderBy: { archivedAt: 'asc' },
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { id: true },
    });
    const annonceArchiveeIds = annoncesArchivees.map(({ id }) => id);
    const vieuxSponsors = await tx.sponsor.findMany({
      where: {
        actif: false,
        deactivatedAt: { lte: retentionSponsor },
        lots: { none: {} },
      },
      orderBy: { deactivatedAt: 'asc' },
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { id: true },
    });
    const vieuxSponsorIds = vieuxSponsors.map(({ id }) => id);
    const vieuxAuditsTirage = await tx.raffleDrawAudit.findMany({
      where: {
        adminUserId: { not: null },
        executedAt: { lte: retentionAuditTirage },
      },
      orderBy: { executedAt: 'asc' },
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { id: true },
    });
    const auditsTirageIds = vieuxAuditsTirage.map(({ id }) => id);
    const candidatesFraudFlags = await tx.fraudFlag.findMany({
      where: fraudWhere,
      orderBy: { examineeAt: 'asc' },
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { id: true },
    });
    const fraudIds = candidatesFraudFlags.map(({ id }) => id);
    const candidatesTickets = await tx.raffleTicket.findMany({
      where: {
        createdAt: { lt: retentionTickets },
        winner: { is: null },
        raffle: {
          statut: { in: [RaffleStatus.TIRE, RaffleStatus.RONDE_MANQUEE] },
          dateTirage: { lt: retentionTickets },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { id: true },
    });
    const ticketIds = candidatesTickets.map(({ id }) => id);
    const ticketWhere = { id: { in: ticketIds } };
    const participantsTirageExpires = await tx.raffleDrawParticipant.findMany({
      where: {
        raffle: {
          is: {
            statut: RaffleStatus.TIRE,
            resultatPublieAt: { lte: retentionAuditTirage },
          },
        },
      },
      orderBy: [{ raffleId: 'asc' }, { position: 'asc' }],
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { raffleId: true, ticketId: true },
    });
    const participantsTirageExpiresWhere = {
      OR: participantsTirageExpires.map(({ raffleId, ticketId }) => ({
        raffleId,
        ticketId,
      })),
    };
    const grainesServeurExpirees = await tx.raffleServerSeed.findMany({
      where: {
        raffle: {
          is: {
            statut: RaffleStatus.TIRE,
            resultatPublieAt: { lte: retentionAuditTirage },
          },
        },
      },
      orderBy: { raffleId: 'asc' },
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { raffleId: true },
    });
    const grainesServeurExpireesWhere = {
      raffleId: { in: grainesServeurExpirees.map(({ raffleId }) => raffleId) },
    };
    const gagnantsAnonymisesCandidates = await tx.raffleWinner.findMany({
      where: {
        remiseClotureeAt: { lte: seuilRemiseGagnant },
        OR: [
          { userId: { not: null } },
          { ticketId: { not: null } },
          { remiseClotureeParId: { not: null } },
        ],
      },
      orderBy: { remiseClotureeAt: 'asc' },
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { id: true, ticketId: true },
    });
    const purchaseWhere = {
      userId: null,
      retentionExpiresAt: { lte: echeanceAchats },
    };
    const eligibiliteCompte = {
      role: 'VIEWER' as const,
      actif: true,
      fraudFlags: { none: { statut: 'OUVERTE' as const } },
      raffleTickets: {
        none: {
          raffle: {
            is: {
              statut: {
                in: [
                  RaffleStatus.OUVERT,
                  RaffleStatus.EN_ATTENTE_BEACON,
                  RaffleStatus.CLOTURE,
                ],
              },
            },
          },
        },
      },
      raffleWinners: {
        none: {},
      },
      announcementsCreated: { none: {} },
      contentsCreated: { none: {} },
      contentsUpdated: { none: {} },
      contentVersions: { none: {} },
      auditEvents: { none: {} },
      raffleDrawAudits: { none: {} },
      watchSessions: {
        none: {
          OR: [
            { statut: 'EN_COURS' as const },
            { dernierHeartbeatAt: { gte: retentionVisionnage } },
          ],
        },
      },
    };
    const comptesApreavis = await tx.user.findMany({
      where: {
        ...eligibiliteCompte,
        retentionNoticeSentAt: null,
        OR: [
          { derniereVisiteAt: { lte: seuilPreavis } },
          { derniereVisiteAt: null, createdAt: { lte: seuilPreavis } },
        ],
      },
      orderBy: { derniereVisiteAt: 'asc' },
      take: 100,
      select: { id: true, email: true },
    });
    const comptesEchus = await tx.user.findMany({
      where: {
        ...eligibiliteCompte,
        retentionNoticeSentAt: { lte: datePreavisEchu },
        OR: [
          { derniereVisiteAt: { lte: echeanceCompte } },
          { derniereVisiteAt: null, createdAt: { lte: echeanceCompte } },
        ],
      },
      orderBy: { retentionNoticeSentAt: 'asc' },
      take: LIMITE_PURGE_DONNEES_METIER,
      select: { id: true },
    });
    const comptesEchusIds = comptesEchus.map(({ id }) => id);

    if (dryRun) {
      return {
        ignore: false,
        oauthStatesSupprimes: await tx.oAuthState.count({
          where: oauthStateWhere,
        }),
        codesAppariementSupprimes: await tx.extensionPairingToken.count({
          where: pairingWhere,
        }),
        sessionsCloturees: await tx.watchSession.count({
          where: inactiveWhere,
        }),
        sessionsAuthSupprimees: candidatesSessionsAuth.length,
        sessionsVisionnageSupprimees: watchSessionIds.length,
        signauxFraudeSupprimes: fraudIds.length,
        ticketsNonGagnantsSupprimes: ticketIds.length,
        contentAuditEventsSupprimes: contentAuditIds.length,
        contentVersionsSupprimees: contentVersionIds.length,
        annoncesArchiveesSupprimees: annonceArchiveeIds.length,
        sponsorsSupprimes: vieuxSponsorIds.length,
        auditsTirageAnonymises: auditsTirageIds.length,
        gagnantsAnonymises: gagnantsAnonymisesCandidates.length,
        participantsTirageSupprimes: participantsTirageExpires.length,
        grainesServeurSupprimees: grainesServeurExpirees.length,
        achatsExpires: await tx.shopPurchase.count({ where: purchaseWhere }),
        dryRun: true,
        jetonsEmailSupprimes:
          (await emailTokensPrisma.emailVerificationToken.count({
            where: emailTokensWhere,
          })) +
          (await emailTokensPrisma.emailChangeToken.count({
            where: emailTokensWhere,
          })) +
          (await emailTokensPrisma.passwordResetToken.count({
            where: emailTokensWhere,
          })),
        appareilsExtensionSupprimes:
          await emailTokensPrisma.extensionPairing.count({
            where: pairingsWhere,
          }),
        avertissementsInactiviteEnvoyes: 0,
        avertissementsInactiviteEnAttente: await tx.user.count({
          where: {
            ...eligibiliteCompte,
            retentionNoticeSentAt: null,
            OR: [
              { derniereVisiteAt: { lte: seuilPreavis } },
              { derniereVisiteAt: null, createdAt: { lte: seuilPreavis } },
            ],
          },
        }),
        comptesAnonymises: comptesEchusIds.length,
        ledgerPointsExpiresPlanifies: 0,
        ledgerPointsSupprimes: await tx.pointsTransaction.count({
          where: { userId: null, retentionExpiresAt: { lte: maintenant } },
        }),
      };
    }

    const oauthStates = await tx.oAuthState.deleteMany({
      where: oauthStateWhere,
    });
    const codesAppariement = await tx.extensionPairingToken.deleteMany({
      where: pairingWhere,
    });
    const sessions = await tx.watchSession.updateMany({
      where: inactiveWhere,
      data: closeData,
    });
    const sessionsAuth = candidatesSessionsAuth.length
      ? await tx.authSession.deleteMany({
          where: sessionsAuthWhere,
        })
      : { count: 0 };
    const emailTokenResults = await Promise.all([
      emailTokensPrisma.emailVerificationToken.deleteMany({
        where: emailTokensWhere,
      }),
      emailTokensPrisma.emailChangeToken.deleteMany({
        where: emailTokensWhere,
      }),
      emailTokensPrisma.passwordResetToken.deleteMany({
        where: emailTokensWhere,
      }),
    ]);
    const pairings = await emailTokensPrisma.extensionPairing.deleteMany({
      where: pairingsWhere,
    });
    for (const gagnant of gagnantsAnonymisesCandidates) {
      await tx.raffleWinner.update({
        where: { id: gagnant.id },
        data: {
          userId: null,
          ticketId: null,
          remiseClotureeParId: null,
        },
      });
    }
    const ticketGagnantIds = gagnantsAnonymisesCandidates
      .map(({ ticketId }) => ticketId)
      .filter((ticketId): ticketId is string => ticketId !== null);
    if (ticketGagnantIds.length) {
      await tx.raffleTicket.deleteMany({
        where: { id: { in: ticketGagnantIds } },
      });
    }
    const achatsExpires = await tx.shopPurchase.deleteMany({
      where: purchaseWhere,
    });
    const participantsTirageSupprimes = participantsTirageExpires.length
      ? await tx.raffleDrawParticipant.deleteMany({
          where: participantsTirageExpiresWhere,
        })
      : { count: 0 };
    const grainesServeurSupprimees = grainesServeurExpirees.length
      ? await tx.raffleServerSeed.deleteMany({
          where: grainesServeurExpireesWhere,
        })
      : { count: 0 };
    let avertissementsInactiviteEnvoyes = 0;
    if (options.mail) {
      for (const compte of comptesApreavis) {
        const reservationPreavis = await tx.user.updateMany({
          where: {
            id: compte.id,
            ...eligibiliteCompte,
            retentionNoticeSentAt: null,
            OR: [
              { derniereVisiteAt: { lte: seuilPreavis } },
              { derniereVisiteAt: null, createdAt: { lte: seuilPreavis } },
            ],
          },
          data: { retentionNoticeSentAt: maintenant },
        });
        if (reservationPreavis.count !== 1) continue;
        try {
          await options.mail.send({
            to: compte.email,
            subject: 'Ton compte Skkup arrive à échéance',
            text: 'Ton compte Skkup est inactif. Il sera supprimé ou anonymisé après 24 mois sans activité. Pour le conserver, connecte-toi à https://skkup.fr/connexion dans les 30 prochains jours. Les dossiers de remise de lot, de fraude ou de tirage en cours sont traités séparément.',
            html: '<p>Ton compte Skkup est inactif. Il sera supprimé ou anonymisé après 24 mois sans activité.</p><p>Pour le conserver, connecte-toi à <a href="https://skkup.fr/connexion">Skkup</a> dans les 30 prochains jours.</p><p>Les dossiers de remise de lot, de fraude ou de tirage en cours sont traités séparément.</p>',
          });
          avertissementsInactiviteEnvoyes += 1;
        } catch {
          await tx.user.updateMany({
            where: { id: compte.id, retentionNoticeSentAt: maintenant },
            data: { retentionNoticeSentAt: null },
          });
          // Un échec individuel n'empêche pas les autres purges. Le préavis
          // reste dû et sera retenté au prochain passage du worker.
        }
      }
    }
    let ledgerPointsExpiresPlanifies = 0;
    let comptesAnonymises = 0;
    if (comptesEchusIds.length) {
      const comptesVerrouilles = await tx.user.updateMany({
        where: {
          ...eligibiliteCompte,
          id: { in: comptesEchusIds },
          retentionNoticeSentAt: { lte: datePreavisEchu },
          OR: [
            { derniereVisiteAt: { lte: echeanceCompte } },
            { derniereVisiteAt: null, createdAt: { lte: echeanceCompte } },
          ],
        },
        data: { actif: false },
      });
      if (comptesVerrouilles.count !== comptesEchusIds.length) {
        throw new Error(
          'Eligibility changed during account retention cleanup.',
        );
      }
      const gagnantsRestants = await tx.raffleWinner.count({
        where: { userId: { in: comptesEchusIds } },
      });
      // If a batch contains more than 500 winners, leave the account inactive
      // and process the next winner batch on the next maintenance run.
      if (gagnantsRestants === 0) {
        const echeanceLedger = ajouterMoisCalendairesUTC(
          maintenant,
          RETENTION_LEDGER_APRES_CLOTURE_MOIS,
        );
        const ledger = await tx.pointsTransaction.updateMany({
          where: { userId: { in: comptesEchusIds } },
          data: { userId: null, retentionExpiresAt: echeanceLedger },
        });
        ledgerPointsExpiresPlanifies = ledger.count;
        await tx.watchSession.updateMany({
          where: { userId: { in: comptesEchusIds } },
          data: { userId: null },
        });
        await tx.raffleTicket.deleteMany({
          where: { userId: { in: comptesEchusIds }, raffleId: null },
        });
        await tx.raffleTicket.updateMany({
          where: { userId: { in: comptesEchusIds } },
          data: { userId: null },
        });
        await tx.shopPurchase.updateMany({
          where: { userId: { in: comptesEchusIds } },
          data: {
            userId: null,
            retentionExpiresAt: ajouterMoisCalendairesUTC(
              maintenant,
              RETENTION_ACHAT_APRES_CLOTURE_MOIS,
            ),
          },
        });
        await tx.scratchCard.updateMany({
          where: { userId: { in: comptesEchusIds } },
          data: { userId: null },
        });
        await tx.fraudFlag.updateMany({
          where: { userId: { in: comptesEchusIds } },
          data: { userId: null },
        });
        const deleted = await tx.user.deleteMany({
          where: { id: { in: comptesEchusIds } },
        });
        comptesAnonymises = deleted.count;
      }
    }
    const ledgerExpire = await tx.pointsTransaction.deleteMany({
      where: { userId: null, retentionExpiresAt: { lte: maintenant } },
    });
    if (watchSessionIds.length) {
      await tx.pointsTransaction.updateMany({
        where: { watchSessionId: { in: watchSessionIds } },
        data: { watchSessionId: null },
      });
    }
    const watchSessions = watchSessionIds.length
      ? await tx.watchSession.deleteMany({ where: watchWhere })
      : { count: 0 };

    const fraudFlags = fraudIds.length
      ? await tx.fraudFlag.deleteMany({ where: { id: { in: fraudIds } } })
      : { count: 0 };
    const tickets = ticketIds.length
      ? await tx.raffleTicket.deleteMany({ where: ticketWhere })
      : { count: 0 };
    const contentAudit = contentAuditIds.length
      ? await tx.contentAuditEvent.deleteMany({
          where: { id: { in: contentAuditIds } },
        })
      : { count: 0 };
    const contentVersions = contentVersionIds.length
      ? await tx.contentVersion.deleteMany({
          where: { id: { in: contentVersionIds } },
        })
      : { count: 0 };
    const annoncesArchiveesSupprimees = annonceArchiveeIds.length
      ? await tx.announcement.deleteMany({
          where: {
            id: { in: annonceArchiveeIds },
            status: 'ARCHIVED',
            archivedAt: { lte: retentionAnnonceArchivee },
          },
        })
      : { count: 0 };
    const auditsTirage = auditsTirageIds.length
      ? await tx.raffleDrawAudit.updateMany({
          where: { id: { in: auditsTirageIds }, adminUserId: { not: null } },
          data: { adminUserId: null },
        })
      : { count: 0 };
    const sponsorsSupprimes = vieuxSponsorIds.length
      ? await tx.sponsor.deleteMany({
          where: {
            id: { in: vieuxSponsorIds },
            actif: false,
            deactivatedAt: { lte: retentionSponsor },
            lots: { none: {} },
          },
        })
      : { count: 0 };

    return {
      ignore: false,
      oauthStatesSupprimes: oauthStates.count,
      codesAppariementSupprimes: codesAppariement.count,
      sessionsCloturees: sessions.count,
      sessionsAuthSupprimees: sessionsAuth.count,
      sessionsVisionnageSupprimees: watchSessions.count,
      signauxFraudeSupprimes: fraudFlags.count,
      ticketsNonGagnantsSupprimes: tickets.count,
      contentAuditEventsSupprimes: contentAudit.count,
      contentVersionsSupprimees: contentVersions.count,
      annoncesArchiveesSupprimees: annoncesArchiveesSupprimees.count,
      sponsorsSupprimes: sponsorsSupprimes.count,
      auditsTirageAnonymises: auditsTirage.count,
      gagnantsAnonymises: gagnantsAnonymisesCandidates.length,
      participantsTirageSupprimes: participantsTirageSupprimes.count,
      grainesServeurSupprimees: grainesServeurSupprimees.count,
      achatsExpires: achatsExpires.count,
      dryRun: false,
      jetonsEmailSupprimes: emailTokenResults.reduce(
        (sum, item) => sum + item.count,
        0,
      ),
      appareilsExtensionSupprimes: pairings.count,
      avertissementsInactiviteEnvoyes,
      avertissementsInactiviteEnAttente:
        comptesApreavis.length - avertissementsInactiviteEnvoyes,
      comptesAnonymises,
      ledgerPointsExpiresPlanifies,
      ledgerPointsSupprimes: ledgerExpire.count,
    };
  });
}
