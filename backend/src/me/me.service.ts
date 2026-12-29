import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  PointsTransactionType,
  RaffleStatus,
} from '../../generated/prisma/enums';
import { RealtimeService } from '../realtime/realtime.service';

// Pagination par défaut de l'historique de points.
const HISTORIQUE_LIMITE_PAR_DEFAUT = 20;
const HISTORIQUE_LIMITE_MAX = 100;

// Pagination par défaut des tickets de tirage de l'utilisateur.
const TICKETS_LIMITE_PAR_DEFAUT = 20;
const TICKETS_LIMITE_MAX = 100;
const RESUME_LIMITE_PAR_DEFAUT = 6;
const RESUME_LIMITE_MAX = 20;
const FENETRE_ACTIVITE_RECENTE_JOURS = 7;
const FUSEAU_HORAIRE_PAR_DEFAUT = 'Europe/Paris';

type DateCalendrier = { annee: number; mois: number; jour: number };

function fuseauHoraireValide(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: value,
    }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

function dateCalendrierDansFuseau(
  date: Date,
  timeZone: string,
): DateCalendrier {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const valeur = (type: 'year' | 'month' | 'day') =>
    Number(parts.find((part) => part.type === type)?.value);
  return { annee: valeur('year'), mois: valeur('month'), jour: valeur('day') };
}

function cleDateCalendrier(date: DateCalendrier): string {
  return `${date.annee.toString().padStart(4, '0')}-${date.mois
    .toString()
    .padStart(2, '0')}-${date.jour.toString().padStart(2, '0')}`;
}

function cleJourCalendrierPrecedent(date: DateCalendrier): string {
  const precedent = new Date(
    Date.UTC(date.annee, date.mois - 1, date.jour - 1),
  );
  return cleDateCalendrier({
    annee: precedent.getUTCFullYear(),
    mois: precedent.getUTCMonth() + 1,
    jour: precedent.getUTCDate(),
  });
}

@Injectable()
export class MeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  // ─── Profil ────────────────────────────────────────────────────────────────
  async profil(userId: string) {
    // Sélection explicite des champs : le passwordHash ne doit jamais
    // sortir du service, même par inadvertance.
    const utilisateur = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        emailChangeTokens: {
          where: { consumedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { newEmail: true },
        },
        pseudo: true,
        role: true,
        soldePoints: true,
        streakActuel: true,
        streakMax: true,
        dernierCheckinAt: true,
        derniereVisiteAt: true,
        timeZone: true,
        createdAt: true,
      },
    });
    if (!utilisateur) {
      throw new NotFoundException('Utilisateur introuvable.');
    }
    const { emailChangeTokens, ...profil } = utilisateur;
    return {
      ...profil,
      pendingEmail: emailChangeTokens?.[0]?.newEmail ?? null,
    };
  }

  /** Statistiques cumulées, lues exclusivement pour le compte authentifié. */
  async resumeCompte(userId: string) {
    const [profil, visionnage, tickets, cartes, achats, filleuls] =
      await Promise.all([
        this.prisma.user.findUnique({
          where: { id: userId },
          select: { streakMax: true },
        }),
        this.prisma.watchSession.aggregate({
          where: { userId, dureeValideeSecondes: { gt: 0 } },
          _sum: { dureeValideeSecondes: true },
          _count: { _all: true },
        }),
        this.prisma.raffleTicket.count({ where: { userId } }),
        this.prisma.scratchCard.groupBy({
          by: ['grattee'],
          where: { userId },
          _count: { _all: true },
        }),
        this.prisma.shopPurchase.count({ where: { userId } }),
        this.prisma.user.count({ where: { parrainId: userId } }),
      ]);

    if (!profil) throw new NotFoundException('Utilisateur introuvable.');

    const cartesGrattees =
      cartes.find((groupe) => groupe.grattee)?._count._all ?? 0;
    const cartesTotal = cartes.reduce(
      (total, groupe) => total + groupe._count._all,
      0,
    );
    return {
      validatedWatchSeconds: visionnage._sum.dureeValideeSecondes ?? 0,
      validatedWatchSessions: visionnage._count._all,
      bestStreak: profil.streakMax,
      raffleTickets: tickets,
      scratchCardsTotal: cartesTotal,
      scratchCardsScratched: cartesGrattees,
      purchases: achats,
      referrals: filleuls,
    };
  }

  /**
   * Contrat de lecture unique pour le dashboard viewer V3.
   * Les compteurs sont bornés à l'utilisateur authentifié et les sessions
   * sont agrégées côté base afin d'éviter de reconstruire le temps de
   * visionnage dans le client.
   */
  async resumeDashboard(userId: string) {
    const dateDebutActivite = new Date(
      Date.now() - FENETRE_ACTIVITE_RECENTE_JOURS * 24 * 60 * 60 * 1000,
    );
    const [profil, sessions, transactions, sessionsRecentes, tickets, cartes] =
      await Promise.all([
        this.prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            pseudo: true,
            soldePoints: true,
            streakActuel: true,
            streakMax: true,
            dernierCheckinAt: true,
            derniereVisiteAt: true,
          },
        }),
        this.prisma.watchSession.aggregate({
          where: { userId },
          _sum: { dureeValideeSecondes: true },
          _count: { _all: true },
        }),
        this.prisma.pointsTransaction.findMany({
          where: {
            userId,
            createdAt: { gte: dateDebutActivite },
            OR: [
              { type: { not: PointsTransactionType.WATCH_TIME } },
              {
                type: PointsTransactionType.WATCH_TIME,
                watchSessionId: null,
              },
            ],
          },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            watchSessionId: true,
            type: true,
            montant: true,
            createdAt: true,
            watchSession: {
              select: {
                platform: true,
                streamExternalId: true,
                dureeValideeSecondes: true,
              },
            },
          },
        }),
        this.prisma.watchSession.findMany({
          where: {
            userId,
            dureeValideeSecondes: { gt: 0 },
            dernierHeartbeatAt: { gte: dateDebutActivite },
          },
          orderBy: { dernierHeartbeatAt: 'desc' },
          select: {
            id: true,
            dernierHeartbeatAt: true,
            platform: true,
            streamExternalId: true,
            dureeValideeSecondes: true,
          },
        }),
        this.prisma.raffleTicket.count({ where: { userId } }),
        this.prisma.scratchCard.count({ where: { userId, grattee: false } }),
      ]);

    if (!profil) throw new NotFoundException('Utilisateur introuvable.');

    const creditsWatchTime = sessionsRecentes.length
      ? await this.prisma.pointsTransaction.groupBy({
          by: ['watchSessionId'],
          where: {
            userId,
            type: PointsTransactionType.WATCH_TIME,
            watchSessionId: {
              in: sessionsRecentes.map((session) => session.id),
            },
          },
          _sum: { montant: true },
        })
      : [];
    const creditsParSession = new Map(
      creditsWatchTime.map((credit) => [
        credit.watchSessionId,
        credit._sum.montant ?? 0,
      ]),
    );
    const activitesTransactions = transactions.map((transaction) => ({
      id: transaction.id,
      type: transaction.type,
      montant: transaction.montant,
      createdAt: transaction.createdAt,
      session: transaction.watchSession,
    }));
    const activitesSessions = sessionsRecentes.map((session) => ({
      id: `watch-session:${session.id}`,
      type: PointsTransactionType.WATCH_TIME,
      montant: creditsParSession.get(session.id) ?? 0,
      createdAt: session.dernierHeartbeatAt,
      session: {
        platform: session.platform,
        streamExternalId: session.streamExternalId,
        dureeValideeSecondes: session.dureeValideeSecondes,
      },
    }));

    return {
      profil,
      visionnage: {
        secondesValidees: sessions._sum.dureeValideeSecondes ?? 0,
        sessions: sessions._count._all,
      },
      activite: {
        ticketsTirage: tickets,
        cartesAGratterDisponibles: cartes,
      },
      // Une activité représente une session de visionnage avec la somme de
      // tous ses crédits WATCH_TIME liés. Les autres transactions restent
      // individuelles. Un WATCH_TIME peut afficher zéro sans ligne de ledger;
      // le résultat RIEN d'une carte crée, lui, une transaction d'activité à
      // zéro sans modifier le solde.
      transactionsRecentes: [
        ...activitesTransactions,
        ...activitesSessions,
      ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    };
  }

  // ─── Historique de points ──────────────────────────────────────────────────
  async historiquePoints(userId: string, page?: number, limit?: number) {
    const pageCourante = page && page > 0 ? page : 1;
    const taillePage = Math.min(
      limit && limit > 0 ? limit : HISTORIQUE_LIMITE_PAR_DEFAUT,
      HISTORIQUE_LIMITE_MAX,
    );

    // Le filtre porte toujours sur l'utilisateur authentifié : aucun
    // identifiant fourni par le client n'entre dans cette requête.
    const where = { userId };

    const [transactions, total] = await Promise.all([
      this.prisma.pointsTransaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (pageCourante - 1) * taillePage,
        take: taillePage,
      }),
      this.prisma.pointsTransaction.count({ where }),
    ]);

    return {
      transactions,
      page: pageCourante,
      limit: taillePage,
      total,
      totalPages: Math.ceil(total / taillePage),
    };
  }

  /**
   * Agrégat de lecture pour le dashboard viewer.
   *
   * Il ne remplace pas les contrats paginés : il évite simplement que la
   * page Récompenses fasse plusieurs lectures indépendantes et affiche des
   * blocs provenant d'instantanés différents. Toutes les données sont
   * filtrées par l'utilisateur authentifié.
   */
  async resumeRecompenses(userId: string, limit?: number) {
    const taille = Math.min(
      limit && limit > 0 ? limit : RESUME_LIMITE_PAR_DEFAUT,
      RESUME_LIMITE_MAX,
    );

    const [profil, cartes, transactions, tickets] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          pseudo: true,
          soldePoints: true,
          streakActuel: true,
          streakMax: true,
        },
      }),
      this.prisma.scratchCard.findMany({
        where: { userId, grattee: false },
        orderBy: { createdAt: 'desc' },
        take: taille,
      }),
      this.prisma.pointsTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: taille,
      }),
      this.prisma.raffleTicket.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: taille,
        include: {
          raffle: { select: { id: true, titre: true, statut: true } },
          winner: { select: { lot: { select: { id: true, nom: true } } } },
        },
      }),
    ]);

    if (!profil) throw new NotFoundException('Utilisateur introuvable.');

    return {
      profil,
      cartes,
      transactions,
      tickets: tickets.map((ticket) => ({
        ticketId: ticket.id,
        raffleId: ticket.raffle?.id ?? null,
        raffleTitre: ticket.raffle?.titre ?? null,
        raffleStatut: ticket.raffle?.statut ?? null,
        enAttente: ticket.raffleId === null,
        obtenuLe: ticket.createdAt,
        gagnant: ticket.winner !== null,
        lot: ticket.winner
          ? { id: ticket.winner.lot.id, nom: ticket.winner.lot.nom }
          : null,
      })),
      limite: taille,
    };
  }

  // ─── Tickets de tirage ─────────────────────────────────────────────────────
  /**
   * Liste les tickets de tirage obtenus par l'utilisateur authentifié,
   * avec le statut du tirage associé et, s'il a déjà eu lieu, le résultat
   * (gagnant ou non). Le filtre porte toujours sur l'utilisateur du JWT,
   * jamais sur un identifiant fourni par le client.
   */
  async mesTicketsTirage(userId: string, page?: number, limit?: number) {
    const pageCourante = page && page > 0 ? page : 1;
    const taillePage = Math.min(
      limit && limit > 0 ? limit : TICKETS_LIMITE_PAR_DEFAUT,
      TICKETS_LIMITE_MAX,
    );

    const where = { userId };

    const [tickets, total] = await Promise.all([
      this.prisma.raffleTicket.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (pageCourante - 1) * taillePage,
        take: taillePage,
        include: {
          raffle: { select: { id: true, titre: true, statut: true } },
          winner: {
            select: {
              lot: { select: { id: true, nom: true } },
            },
          },
        },
      }),
      this.prisma.raffleTicket.count({ where }),
    ]);

    return {
      tickets: tickets.map((ticket) => ({
        ticketId: ticket.id,
        raffleId: ticket.raffle?.id ?? null,
        raffleTitre: ticket.raffle?.titre ?? null,
        raffleStatut: ticket.raffle?.statut ?? null,
        enAttente: ticket.raffleId === null,
        obtenuLe: ticket.createdAt,
        gagnant: ticket.winner !== null,
        lot: ticket.winner
          ? { id: ticket.winner.lot.id, nom: ticket.winner.lot.nom }
          : null,
      })),
      page: pageCourante,
      limit: taillePage,
      total,
      totalPages: Math.ceil(total / taillePage),
    };
  }

  async inscrireTirage(userId: string, raffleId: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId + raffleId}, 0))::text`;
      // Serialize registration with the draw transaction, which conditionally
      // updates this same raffle row before freezing the participant list.
      // Without the row lock, a request can read OUVERT, pause before its
      // ticket insert, then commit a ticket after the draw has published a
      // fingerprint that excludes it.
      await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "raffles" WHERE "id" = ${raffleId} FOR UPDATE
      `;
      const raffle = await tx.raffle.findUnique({
        where: { id: raffleId },
        select: {
          id: true,
          statut: true,
          dateOuverture: true,
          dateTirage: true,
        },
      });
      if (!raffle) throw new NotFoundException('Raffle not found.');
      const maintenant = new Date();
      if (
        raffle.statut !== RaffleStatus.OUVERT ||
        raffle.dateOuverture > maintenant ||
        raffle.dateTirage <= maintenant
      ) {
        throw new ConflictException(
          'This raffle is not open for registration.',
        );
      }
      const existant = await tx.raffleTicket.findFirst({
        where: { raffleId, userId },
        select: { id: true },
      });
      if (existant)
        throw new ConflictException(
          'You are already registered for this raffle.',
        );
      const ticket = await tx.raffleTicket.create({
        data: { raffleId, userId },
      });
      return { ticketId: ticket.id, raffleId: ticket.raffleId };
    });
  }

  async affecterTicketTirage(
    userId: string,
    ticketId: string,
    raffleId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))::text`;
      await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "raffle_tickets" WHERE "id" = ${ticketId} FOR UPDATE
      `;

      const ticket = await tx.raffleTicket.findUnique({
        where: { id: ticketId },
        select: {
          id: true,
          userId: true,
          raffleId: true,
          sourceScratchCardId: true,
        },
      });
      if (!ticket || ticket.userId !== userId || !ticket.sourceScratchCardId) {
        throw new NotFoundException('Pending raffle ticket not found.');
      }
      if (ticket.raffleId === raffleId) {
        return { ticketId: ticket.id, raffleId, affecte: true };
      }
      if (ticket.raffleId !== null) {
        throw new ConflictException('This ticket is already assigned.');
      }

      await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "raffles" WHERE "id" = ${raffleId} FOR UPDATE
      `;
      const raffle = await tx.raffle.findUnique({
        where: { id: raffleId },
        select: {
          id: true,
          statut: true,
          dateOuverture: true,
          dateTirage: true,
        },
      });
      if (!raffle) throw new NotFoundException('Raffle not found.');
      const maintenant = new Date();
      if (
        raffle.statut !== RaffleStatus.OUVERT ||
        raffle.dateOuverture > maintenant ||
        raffle.dateTirage <= maintenant
      ) {
        throw new ConflictException(
          'This raffle is not open for registration.',
        );
      }

      const affectation = await tx.raffleTicket.updateMany({
        where: {
          id: ticketId,
          userId,
          raffleId: null,
          sourceScratchCardId: { not: null },
        },
        data: { raffleId },
      });
      if (affectation.count !== 1) {
        throw new ConflictException('This ticket is no longer available.');
      }
      return { ticketId, raffleId, affecte: true };
    });
  }

  // ─── Visite quotidienne ────────────────────────────────────────────────────
  async checkinQuotidien(userId: string, fuseauDemande?: string) {
    const maintenant = new Date();

    const resultat = await this.prisma.$transaction(async (tx) => {
      // Sérialise la lecture et la décision d'éligibilité pour ce compte,
      // y compris avec plusieurs instances du backend.
      await tx.$queryRaw`
        SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))::text
      `;

      const utilisateur = await tx.user.findUnique({
        where: { id: userId },
      });
      if (!utilisateur) {
        throw new NotFoundException('Utilisateur introuvable.');
      }

      const fuseauPersisted = fuseauHoraireValide(utilisateur.timeZone);
      const fuseauPourCompte =
        fuseauPersisted ??
        (utilisateur.timeZone == null
          ? (fuseauHoraireValide(fuseauDemande) ?? FUSEAU_HORAIRE_PAR_DEFAUT)
          : FUSEAU_HORAIRE_PAR_DEFAUT);
      const jourAujourdhui = dateCalendrierDansFuseau(
        maintenant,
        fuseauPourCompte,
      );
      const cleAujourdhui = cleDateCalendrier(jourAujourdhui);
      const cleHier = cleJourCalendrierPrecedent(jourAujourdhui);
      const cleDernierCheckin = utilisateur.dernierCheckinAt
        ? cleDateCalendrier(
            dateCalendrierDansFuseau(
              utilisateur.dernierCheckinAt,
              fuseauPourCompte,
            ),
          )
        : null;

      if (cleDernierCheckin === cleAujourdhui) {
        throw new ConflictException("Visite déjà enregistrée aujourd'hui.");
      }

      const visiteConsecutive = cleDernierCheckin === cleHier;

      const nouveauStreak = visiteConsecutive
        ? utilisateur.streakActuel + 1
        : 1;

      const utilisateurMisAJour = await tx.user.update({
        where: { id: userId },
        data: {
          dernierCheckinAt: maintenant,
          derniereVisiteAt: maintenant,
          streakActuel: nouveauStreak,
          streakMax: Math.max(utilisateur.streakMax, nouveauStreak),
          ...(fuseauPersisted ? {} : { timeZone: fuseauPourCompte }),
        },
      });

      const cartesDebloquees: Array<{ id: string; streakPalier: number }> = [];
      const dernierJourDuMois = new Date(
        Date.UTC(jourAujourdhui.annee, jourAujourdhui.mois, 0),
      ).getUTCDate();
      const palierMensuelAtteint =
        jourAujourdhui.jour === dernierJourDuMois &&
        nouveauStreak >= dernierJourDuMois;
      const cartesClassicSupplementaires =
        nouveauStreak === 3
          ? 1
          : nouveauStreak === 7 || nouveauStreak === 14 || palierMensuelAtteint
            ? 2
            : 0;
      const cartesPremiumSupplementaires =
        nouveauStreak === 14 ? 1 : palierMensuelAtteint ? 2 : 0;
      const nombreCartesClassic = 1 + cartesClassicSupplementaires;
      for (let index = 0; index < nombreCartesClassic; index += 1) {
        cartesDebloquees.push(
          await tx.scratchCard.create({
            data: {
              userId,
              streakPalier: Math.min(nouveauStreak, 13),
            },
          }),
        );
      }
      for (let index = 0; index < cartesPremiumSupplementaires; index += 1) {
        cartesDebloquees.push(
          await tx.scratchCard.create({
            data: {
              userId,
              streakPalier: nouveauStreak,
            },
          }),
        );
      }
      const carteDebloquee = cartesDebloquees[0] ?? null;

      return {
        streakActuel: utilisateurMisAJour.streakActuel,
        streakMax: utilisateurMisAJour.streakMax,
        soldePoints: utilisateurMisAJour.soldePoints,
        pointsCredites: 0,
        carteDebloquee,
        cartesDebloquees,
      };
    });

    // Notifications émises seulement après le commit : le temps réel ne
    // fait qu'annoncer ce qui est déjà en base.
    this.realtime.notifierStreak(userId, {
      streakActuel: resultat.streakActuel,
      streakMax: resultat.streakMax,
    });
    for (const carte of resultat.cartesDebloquees) {
      this.realtime.notifierCarteDebloquee(userId, {
        carteId: carte.id,
        streakPalier: carte.streakPalier,
      });
    }

    return resultat;
  }
}
