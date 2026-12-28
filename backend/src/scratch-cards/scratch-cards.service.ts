import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  PointsTransactionType,
  RaffleStatus,
} from '../../generated/prisma/enums';
import { RealtimeService } from '../realtime/realtime.service';
import { randomInt } from 'node:crypto';
import { tiragesAutorisesParApprobationJuridique } from '../raffles/raffle-legal-gate';

type TypeGain = 'points' | 'ticket' | 'scratch_card' | 'rien';

const PALIER_CLASSIC_MAX = 14;

function estCarteClassic(streakPalier: number): boolean {
  return streakPalier < PALIER_CLASSIC_MAX;
}

function typeGainTicketPourCarte(streakPalier: number): TypeGain {
  return estCarteClassic(streakPalier) ? 'scratch_card' : 'ticket';
}

function tirerGainPremium(): { type: TypeGain; montant: number } {
  const tirage = randomInt(100);
  if (tirage < 90) return { type: 'points', montant: 30 };
  if (tirage < 95) return { type: 'points', montant: 40 };
  if (tirage < 99) return { type: 'points', montant: 50 };
  return { type: 'ticket', montant: 1 };
}

function tirerGainClassic(): { type: TypeGain; montant: number } {
  const tirage = randomInt(100);
  if (tirage < 30) return { type: 'rien', montant: 0 };
  if (tirage < 45) return { type: 'points', montant: 5 };
  if (tirage < 55) return { type: 'points', montant: 10 };
  if (tirage < 60) return { type: 'points', montant: 15 };
  return { type: 'scratch_card', montant: 1 };
}

@Injectable()
export class ScratchCardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async lister(userId: string) {
    const gateOuvert = tiragesAutorisesParApprobationJuridique();
    const cartes = await this.prisma.scratchCard.findMany({
      where: {
        userId,
        grattee: false,
        ...(gateOuvert ? {} : { streakPalier: { lt: PALIER_CLASSIC_MAX } }),
      },
      orderBy: { createdAt: 'asc' },
    });
    // A reserved result is returned only to the prepare request that opened
    // the scratch modal. A page refresh or ordinary list request must not
    // disclose it before the user resumes the same card.
    return cartes.map((carte) =>
      carte.gainPrepareAt
        ? { ...carte, gainType: null, gainMontant: null, gainPrepareAt: null }
        : carte,
    );
  }

  async preparer(userId: string, cardId: string) {
    const carte = await this.prisma.scratchCard.findUnique({
      where: { id: cardId },
    });
    if (!carte) {
      throw new NotFoundException('Carte à gratter introuvable.');
    }
    if (carte.userId !== userId) {
      throw new ForbiddenException(
        "Cette carte n'appartient pas à l'utilisateur authentifié.",
      );
    }
    if (carte.grattee) {
      throw new ConflictException('Cette carte a déjà été grattée.');
    }
    if (
      !tiragesAutorisesParApprobationJuridique() &&
      !estCarteClassic(carte.streakPalier)
    ) {
      throw new ServiceUnavailableException(
        'Les cartes Premium sont temporairement suspendues.',
      );
    }
    if (carte.gainPrepareAt) {
      const gainType =
        carte.gainType === 'TICKET' && estCarteClassic(carte.streakPalier)
          ? 'scratch_card'
          : (carte.gainType?.toLowerCase() ?? null);
      return { carte: { ...carte, gainType } };
    }

    const classic = estCarteClassic(carte.streakPalier);
    const gainPrepare =
      carte.gainType === 'TICKET'
        ? { type: typeGainTicketPourCarte(carte.streakPalier), montant: 1 }
        : classic
          ? tirerGainClassic()
          : tirerGainPremium();
    const typeGain = gainPrepare.type;
    const gainMontantPrepare = gainPrepare.montant;

    const gainTypePrepare = typeGain.toUpperCase();
    const marqueurPreparation = new Date();
    await this.prisma.scratchCard.updateMany({
      where: { id: cardId, userId, grattee: false, gainPrepareAt: null },
      data: {
        gainType: gainTypePrepare,
        gainMontant: gainMontantPrepare,
        gainPrepareAt: marqueurPreparation,
      },
    });

    // A concurrent prepare request may have won the compare-and-set above.
    // Re-read its selected result instead of generating or exposing a second.
    const preparee = await this.prisma.scratchCard.findUnique({
      where: { id: cardId },
    });
    if (!preparee) {
      throw new NotFoundException('Carte à gratter introuvable.');
    }
    if (preparee.grattee) {
      throw new ConflictException('Cette carte a déjà été grattée.');
    }
    if (!preparee.gainPrepareAt) {
      throw new ConflictException('La carte n’a pas pu être préparée.');
    }
    return {
      carte: {
        ...preparee,
        gainType: preparee.gainType?.toLowerCase() ?? null,
      },
    };
  }

  async gratter(userId: string, cardId: string) {
    // Preserve the legacy one-request API for existing clients. New clients
    // prepare the result when opening the modal and call this only at 90%.
    await this.preparer(userId, cardId);
    const carte = await this.prisma.scratchCard.findUnique({
      where: { id: cardId },
    });
    if (!carte) {
      throw new NotFoundException('Carte à gratter introuvable.');
    }
    if (carte.userId !== userId) {
      throw new ForbiddenException(
        "Cette carte n'appartient pas à l'utilisateur authentifié.",
      );
    }
    if (carte.grattee) {
      throw new ConflictException('Cette carte a déjà été grattée.');
    }

    const typeGainReserve: TypeGain =
      carte.gainType === 'SCRATCH_CARD' ||
      (carte.gainType === 'TICKET' && estCarteClassic(carte.streakPalier))
        ? 'scratch_card'
        : carte.gainType === 'TICKET'
          ? 'ticket'
          : carte.gainType === 'RIEN'
            ? 'rien'
            : 'points';
    // A reserved ticket uses gainMontant=1 as its ticket marker. If the
    // raffle closes before finalization, its fallback value must come from
    // the card's streak tier rather than that marker.
    const pointsGain = carte.gainMontant ?? 10;

    const resultat = await this.prisma.$transaction(async (tx) => {
      // Solde après crédit, conservé pour la notification temps réel
      // émise une fois la transaction committée.
      let soldePoints: number | null = null;
      let pointsCredites = 0;
      const typeGain = typeGainReserve;
      let raffleOuvert: { id: string } | null = null;
      if (typeGain === 'ticket') {
        raffleOuvert = await tx.raffle.findFirst({
          where: {
            statut: RaffleStatus.OUVERT,
            dateTirage: { gt: new Date() },
          },
          select: { id: true },
          orderBy: { dateTirage: 'asc' },
        });
        // A Premium contest-access result is not converted into points if a
        // raffle closes. Leave the card unconsumed so it can be finalized once
        // a new raffle opens.
        if (!raffleOuvert) {
          throw new ConflictException(
            'Aucun tirage ouvert : ce ticket concours reste en attente.',
          );
        }
      }

      const misAJour = await tx.scratchCard.updateMany({
        where: { id: cardId, grattee: false },
        data: {
          grattee: true,
          gratteeAt: new Date(),
          gainType: typeGain,
          gainMontant: typeGain === 'points' ? pointsGain : 0,
        },
      });
      if (misAJour.count === 0) {
        throw new ConflictException('Cette carte a déjà été grattée.');
      }

      if (typeGain === 'points') {
        await tx.pointsTransaction.create({
          data: {
            userId,
            type: PointsTransactionType.CARTE_A_GRATTER,
            montant: pointsGain,
          },
        });
        const utilisateur = await tx.user.update({
          where: { id: userId },
          data: { soldePoints: { increment: pointsGain } },
        });
        soldePoints = utilisateur.soldePoints;
        pointsCredites = pointsGain;
      } else if (typeGain === 'rien') {
        // Keep the outcome visible in recent activity without changing the
        // user's balance or emitting a points-credit notification.
        await tx.pointsTransaction.create({
          data: {
            userId,
            type: PointsTransactionType.CARTE_A_GRATTER,
            montant: 0,
          },
        });
      }

      let ticketCree = false;
      let carteAGratterCree = false;
      if (typeGain === 'ticket') {
        // `dateTirage` encore à venir en plus du statut OUVERT : un
        // tirage dont l'heure est dépassée est sur le point d'être
        // exécuté par le job planifié. Y ajouter un ticket ferait entrer
        // le porteur dans un tirage déjà en cours de clôture, ticket qui
        // ne serait jamais tiré et qui ferait diverger la liste des
        // participants de l'empreinte publiée avec le résultat.
        // Aucun tirage ouvert pour l'instant (le back-office qui les crée
        // n'existe pas encore à ce stade du projet) : le ticket ne peut
        // pas être attribué, on retombe sur un bonus de points équivalent
        // plutôt que de perdre le gain de l'utilisateur.
        if (raffleOuvert) {
          await tx.raffleTicket.create({
            data: { raffleId: raffleOuvert.id, userId },
          });
          ticketCree = true;
        } else {
          await tx.pointsTransaction.create({
            data: {
              userId,
              type: PointsTransactionType.CARTE_A_GRATTER,
              montant: pointsGain,
            },
          });
          const utilisateur = await tx.user.update({
            where: { id: userId },
            data: { soldePoints: { increment: pointsGain } },
          });
          soldePoints = utilisateur.soldePoints;
          pointsCredites = pointsGain;
        }
      } else if (typeGain === 'scratch_card') {
        await tx.scratchCard.create({
          data: { userId, streakPalier: carte.streakPalier },
        });
        carteAGratterCree = true;
      }

      const carteMiseAJour = await tx.scratchCard.findUniqueOrThrow({
        where: { id: cardId },
      });

      return {
        carte: carteMiseAJour,
        ticketCree,
        carteAGratterCree,
        soldePoints,
        pointsCredites,
      };
    });

    if (resultat.soldePoints !== null) {
      this.realtime.notifierPoints(userId, {
        soldePoints: resultat.soldePoints,
        montant: resultat.pointsCredites,
        type: PointsTransactionType.CARTE_A_GRATTER,
      });
    }

    return {
      carte: resultat.carte,
      ticketCree: resultat.ticketCree,
      carteAGratterCree: resultat.carteAGratterCree,
    };
  }
}
