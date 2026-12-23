import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AnnouncementStatus, RaffleStatus } from '../../generated/prisma/enums';
import { ordreCanonique } from './tirage';
import { executerTirage } from './raffle-draw';
import type {
  CreateRaffleDto,
  DrawRaffleDto,
  UpdateRaffleDto,
} from './dto/create-raffle.dto';
import type { Prisma } from '../../generated/prisma/client';
import { RealtimeService } from '../realtime/realtime.service';
import { tiragesAutorisesParApprobationJuridique } from './raffle-legal-gate';

// Taille de page de la liste publique des participants. Elle est bornée
// pour qu'un tirage à fort volume ne transforme pas une requête GET de
// quelques octets en réponse de plusieurs mégaoctets (amplification).
const TAILLE_PAGE_PARTICIPANTS_PAR_DEFAUT = 500;
const TAILLE_PAGE_PARTICIPANTS_MAX = 2000;
const DUREE_PUBLICATION_RESULTAT_MS = 365 * 24 * 60 * 60 * 1000;

// Ces endpoints sont publics (les tirages et leurs résultats sont
// affichés sur le site sans compte). On n'expose donc jamais d'identité
// technique : côté gagnants, seuls le pseudo et l'identifiant du ticket
// sortent, pas l'email ni l'identifiant utilisateur.
@Injectable()
export class RafflesService {
  private readonly logger = new Logger(RafflesService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly realtime?: RealtimeService,
  ) {}

  async creer(dto: CreateRaffleDto, adminUserId: string) {
    if (!tiragesAutorisesParApprobationJuridique()) {
      throw new ConflictException('Les tirages sont suspendus.');
    }
    const ouverture = new Date(dto.dateOuverture);
    const tirage = new Date(dto.dateTirage);
    if (tirage <= ouverture) {
      throw new BadRequestException(
        "La date du tirage doit être postérieure à l'ouverture.",
      );
    }
    if (dto.lots.length === 0) {
      throw new BadRequestException('Un tirage doit contenir au moins un lot.');
    }

    const raffle = await this.prisma.$transaction(async (tx) => {
      const createdRaffle = await tx.raffle.create({
        data: {
          titre: dto.titre,
          description: dto.description,
          dateOuverture: ouverture,
          dateTirage: tirage,
          engagementGraine: dto.engagementGraine.toLowerCase(),
          lots: {
            create: dto.lots.map((lot) => ({
              nom: lot.nom,
              valeurEstimee: lot.valeurEstimee,
              quantite: lot.quantite,
              fournisseur: lot.fournisseur,
              ...(lot.sponsorId ? { sponsorId: lot.sponsorId } : {}),
              ...(lot.imageUrl ? { imageUrl: lot.imageUrl } : {}),
            })),
          },
        },
        include: { lots: true },
      });

      const formaterDate = (date: Date) =>
        new Intl.DateTimeFormat('fr-FR', {
          dateStyle: 'long',
          timeStyle: 'short',
          timeZone: 'Europe/Paris',
        }).format(date);
      const titreAnnonce = `Nouveau tirage : ${createdRaffle.titre}`.slice(
        0,
        160,
      );
      const texteAnnonce =
        `Tirage « ${createdRaffle.titre} ». ` +
        `Ouverture prévue le ${formaterDate(createdRaffle.dateOuverture)}. ` +
        `Tirage prévu le ${formaterDate(createdRaffle.dateTirage)}.`;

      // Créer d'abord le brouillon puis le publier dans la même transaction
      // conserve la sémantique et les deux traces d'audit du cycle d'annonce.
      const annonce = await tx.announcement.create({
        data: {
          titre: titreAnnonce,
          texte: texteAnnonce,
          status: AnnouncementStatus.DRAFT,
          actif: false,
          debutAt: ouverture,
          finAt: tirage,
          createdById: adminUserId,
        },
      });
      await tx.contentAuditEvent.create({
        data: {
          actorId: adminUserId,
          action: 'RAFFLE_CREATED',
          entityType: 'Raffle',
          entityId: createdRaffle.id,
          metadata: {
            titre: createdRaffle.titre,
            dateOuverture: createdRaffle.dateOuverture.toISOString(),
            dateTirage: createdRaffle.dateTirage.toISOString(),
            announcementId: annonce.id,
          },
        },
      });
      await tx.contentAuditEvent.create({
        data: {
          actorId: adminUserId,
          action: 'ANNOUNCEMENT_CREATED',
          entityType: 'Announcement',
          entityId: annonce.id,
          metadata: {
            titre: annonce.titre,
            status: annonce.status,
            actif: annonce.actif,
            source: 'RAFFLE_CREATED',
            raffleId: createdRaffle.id,
          },
        },
      });

      const annoncePubliee = await tx.announcement.update({
        where: { id: annonce.id },
        data: {
          status: AnnouncementStatus.PUBLISHED,
          actif: true,
        },
      });
      await tx.contentAuditEvent.create({
        data: {
          actorId: adminUserId,
          action: 'ANNOUNCEMENT_PUBLISHED',
          entityType: 'Announcement',
          entityId: annoncePubliee.id,
          metadata: {
            previous: {
              titre: annonce.titre,
              texte: annonce.texte,
              debutAt: annonce.debutAt?.toISOString() ?? null,
              finAt: annonce.finAt?.toISOString() ?? null,
              status: annonce.status,
            },
            current: {
              titre: annoncePubliee.titre,
              texte: annoncePubliee.texte,
              debutAt: annoncePubliee.debutAt?.toISOString() ?? null,
              finAt: annoncePubliee.finAt?.toISOString() ?? null,
              status: annoncePubliee.status,
            },
            source: 'RAFFLE_CREATED',
            raffleId: createdRaffle.id,
          },
        },
      });

      return createdRaffle;
    });

    try {
      this.realtime?.notifierStatutTirage({
        raffleId: raffle.id,
        statut: raffle.statut,
      });
    } catch (error) {
      this.logger.warn(
        `Le tirage ${raffle.id} est créé, mais sa diffusion temps réel a échoué: ${error instanceof Error ? error.message : 'erreur inconnue'}`,
      );
    }

    return raffle;
  }

  async tirer(id: string, adminUserId: string, dto: DrawRaffleDto) {
    if (!tiragesAutorisesParApprobationJuridique()) {
      throw new ConflictException('Les tirages sont suspendus.');
    }
    const engagement = createHash('sha256')
      .update(dto.graineExploitant)
      .digest('hex');
    const raffle = await this.prisma.raffle.findUnique({
      where: { id },
      select: { engagementGraine: true },
    });
    if (!raffle?.engagementGraine || raffle.engagementGraine !== engagement) {
      throw new ConflictException(
        'La graine ne correspond pas à l’engagement publié.',
      );
    }
    const resultat = await executerTirage(this.prisma, id, {
      graineExploitant: dto.graineExploitant,
      entropiePublique: dto.entropiePublique,
      adminUserId,
    });
    if (!resultat) {
      throw new ConflictException(
        'Le tirage est déjà clôturé, déjà effectué ou pas encore éligible.',
      );
    }
    return resultat;
  }

  async modifier(id: string, dto: UpdateRaffleDto, adminUserId: string) {
    if (!tiragesAutorisesParApprobationJuridique()) {
      throw new ConflictException('Les tirages sont suspendus.');
    }
    const current = await this.prisma.raffle.findUnique({
      where: { id },
      include: { lots: true },
    });
    if (!current) throw new NotFoundException('Raffle not found.');
    if (current.statut !== RaffleStatus.OUVERT)
      throw new ConflictException(
        'Published or closed raffles cannot be modified.',
      );
    const dateTirage = dto.dateTirage
      ? new Date(dto.dateTirage)
      : current.dateTirage;
    if (dateTirage <= current.dateOuverture)
      throw new BadRequestException('Draw date must be after opening date.');
    if (dto.lots && dto.lots.length === 0)
      throw new BadRequestException(
        'A raffle must contain at least one prize.',
      );
    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.lots) await tx.raffleLot.deleteMany({ where: { raffleId: id } });
      const raffle = await tx.raffle.update({
        where: { id },
        data: {
          ...(dto.titre === undefined ? {} : { titre: dto.titre }),
          ...(dto.description === undefined
            ? {}
            : { description: dto.description }),
          ...(dto.dateTirage === undefined ? {} : { dateTirage }),
          ...(dto.lots
            ? {
                lots: {
                  create: dto.lots.map((lot) => ({
                    nom: lot.nom,
                    valeurEstimee: lot.valeurEstimee,
                    quantite: lot.quantite,
                    fournisseur: lot.fournisseur,
                    ...(lot.sponsorId ? { sponsorId: lot.sponsorId } : {}),
                    ...(lot.imageUrl ? { imageUrl: lot.imageUrl } : {}),
                  })),
                },
              }
            : {}),
        },
        include: { lots: true },
      });
      await tx.contentAuditEvent.create({
        data: {
          actorId: adminUserId,
          action: 'RAFFLE_UPDATED',
          entityType: 'Raffle',
          entityId: id,
          metadata: { changes: dto } as unknown as Prisma.InputJsonValue,
        },
      });
      return raffle;
    });
    return updated;
  }

  // ─── Liste publique ────────────────────────────────────────────────────────
  async lister() {
    const raffles = await this.prisma.raffle.findMany({
      orderBy: { dateTirage: 'desc' },
      include: {
        lots: {
          orderBy: { id: 'asc' },
          select: {
            id: true,
            nom: true,
            valeurEstimee: true,
            quantite: true,
            fournisseur: true,
            imageUrl: true,
          },
        },
        _count: { select: { tickets: true } },
      },
    });

    return raffles
      .filter(
        (raffle) =>
          tiragesAutorisesParApprobationJuridique() ||
          raffle.statut === RaffleStatus.TIRE,
      )
      .map((raffle) => ({
        id: raffle.id,
        titre: raffle.titre,
        description: raffle.description,
        dateOuverture: raffle.dateOuverture,
        dateTirage: raffle.dateTirage,
        statut: raffle.statut,
        resultatPublieAt: raffle.resultatPublieAt,
        lots: raffle.lots,
        ticketsDistribues: raffle._count.tickets,
      }));
  }

  async listerAdmin() {
    return this.prisma.raffle.findMany({
      orderBy: { dateTirage: 'desc' },
      include: {
        lots: true,
        winners: {
          orderBy: { id: 'asc' },
          select: {
            id: true,
            remiseClotureeAt: true,
            lot: { select: { nom: true } },
          },
        },
        audits: { orderBy: { executedAt: 'desc' }, take: 20 },
        _count: { select: { tickets: true, winners: true } },
      },
    });
  }

  async cloturerRemise(gagnantId: string, adminUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const gagnant = await tx.raffleWinner.findUnique({
        where: { id: gagnantId },
        select: {
          id: true,
          remiseClotureeAt: true,
          raffle: { select: { statut: true } },
        },
      });
      if (!gagnant) throw new NotFoundException('Winner not found.');
      if (gagnant.raffle.statut !== RaffleStatus.TIRE) {
        throw new ConflictException(
          'Delivery can only be closed after the raffle is drawn.',
        );
      }
      if (gagnant.remiseClotureeAt) {
        throw new ConflictException('Winner delivery is already closed.');
      }
      const remiseClotureeAt = new Date();
      const changed = await tx.raffleWinner.updateMany({
        where: { id: gagnantId, remiseClotureeAt: null },
        data: { remiseClotureeAt, remiseClotureeParId: adminUserId },
      });
      if (changed.count !== 1) {
        throw new ConflictException('Winner delivery is already closed.');
      }
      return { id: gagnantId, remiseClotureeAt };
    });
  }

  async historiqueAdmin(id: string) {
    const raffle = await this.prisma.raffle.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!raffle) throw new NotFoundException('Raffle not found.');
    return this.prisma.raffleDrawAudit.findMany({
      where: { raffleId: id },
      orderBy: { executedAt: 'desc' },
      select: {
        id: true,
        adminUserId: true,
        executedAt: true,
        resultHash: true,
        seedCommitment: true,
      },
    });
  }

  // ─── Détail d'un tirage ────────────────────────────────────────────────────
  async detail(id: string) {
    const raffle = await this.prisma.raffle.findUnique({
      where: { id },
      include: {
        lots: {
          orderBy: { id: 'asc' },
          select: {
            id: true,
            nom: true,
            valeurEstimee: true,
            quantite: true,
            fournisseur: true,
            imageUrl: true,
          },
        },
        _count: { select: { tickets: true } },
      },
    });
    if (!raffle) {
      throw new NotFoundException('Tirage introuvable.');
    }
    if (
      !tiragesAutorisesParApprobationJuridique() &&
      raffle.statut !== RaffleStatus.TIRE
    ) {
      throw new NotFoundException('Tirage introuvable.');
    }

    return {
      id: raffle.id,
      titre: raffle.titre,
      description: raffle.description,
      dateOuverture: raffle.dateOuverture,
      dateTirage: raffle.dateTirage,
      statut: raffle.statut,
      resultatPublieAt: raffle.resultatPublieAt,
      lots: raffle.lots,
      ticketsDistribues: raffle._count.tickets,
    };
  }

  // ─── Résultat d'un tirage ──────────────────────────────────────────────────
  async resultat(id: string) {
    const raffle = await this.prisma.raffle.findUnique({
      where: { id },
      include: {
        winners: {
          orderBy: { id: 'asc' },
          include: {
            lot: { select: { id: true, nom: true } },
          },
        },
      },
    });
    if (!raffle) {
      throw new NotFoundException('Tirage introuvable.');
    }
    // Tant que le tirage n'a pas eu lieu, il n'existe aucun résultat à
    // publier : la graine ne doit surtout pas fuiter avant.
    if (raffle.statut !== RaffleStatus.TIRE) {
      throw new NotFoundException(
        "Le résultat de ce tirage n'est pas encore publié.",
      );
    }

    const publicationEncoreActive =
      raffle.resultatPublieAt !== null &&
      raffle.resultatPublieAt !== undefined &&
      raffle.resultatPublieAt.getTime() >
        Date.now() - DUREE_PUBLICATION_RESULTAT_MS;

    return {
      id: raffle.id,
      titre: raffle.titre,
      statut: raffle.statut,
      dateTirage: raffle.dateTirage,
      resultatPublieAt: raffle.resultatPublieAt,
      ...(publicationEncoreActive
        ? { graineAleatoire: raffle.graineAleatoire }
        : {}),
      // Matériel d'audit : la graine ne suffit pas à rejouer le tirage,
      // il faut aussi la liste exacte des participants. On publie son
      // empreinte et son volume ici, la liste elle-même est paginée sur
      // `GET /raffles/:id/participants`.
      ...(publicationEncoreActive
        ? {
            empreinteParticipants: raffle.empreinteParticipants,
            nombreParticipants: raffle.nombreParticipants,
            gagnants: raffle.winners.map((winner) => ({
              lotId: winner.lot.id,
              lotNom: winner.lot.nom,
              ticketId: winner.ticketId,
              // Aucun consentement de publication n'est enregistré par le schéma.
              pseudo: null,
            })),
          }
        : {
            empreinteParticipants: null,
            nombreParticipants: null,
            gagnants: [],
          }),
    };
  }

  // ─── Liste des participants d'un tirage publié ─────────────────────────────
  /**
   * Liste ordonnée des identifiants de tickets ayant participé, dans
   * l'ordre canonique du moteur de tirage. C'est la pièce manquante d'un
   * audit indépendant : avec la graine, elle permet de rejouer la
   * sélection et de retrouver les mêmes gagnants.
   *
   * Publiée uniquement après le tirage, comme la graine : connaître à
   * l'avance la liste et son ordre aiderait un participant à optimiser sa
   * position si la graine venait à fuiter.
   */
  async participants(id: string, page = 0, taille?: number) {
    const raffle = await this.prisma.raffle.findUnique({
      where: { id },
      select: {
        statut: true,
        resultatPublieAt: true,
        empreinteParticipants: true,
        nombreParticipants: true,
      },
    });
    if (!raffle) {
      throw new NotFoundException('Tirage introuvable.');
    }
    if (raffle.statut !== RaffleStatus.TIRE) {
      throw new NotFoundException(
        "La liste des participants n'est publiée qu'après le tirage.",
      );
    }

    if (
      !raffle.resultatPublieAt ||
      raffle.resultatPublieAt.getTime() <=
        Date.now() - DUREE_PUBLICATION_RESULTAT_MS
    ) {
      return {
        id,
        empreinteParticipants: null,
        nombreParticipants: null,
        page: 0,
        taillePage: 0,
        participants: [],
      };
    }

    const tailleDemandee = taille ?? TAILLE_PAGE_PARTICIPANTS_PAR_DEFAUT;
    const taillePage = Math.min(
      Math.max(1, Math.trunc(tailleDemandee)),
      TAILLE_PAGE_PARTICIPANTS_MAX,
    );
    const pageDemandee = Math.max(0, Math.trunc(page));

    const tickets = await this.prisma.raffleTicket.findMany({
      where: { raffleId: id },
      select: { id: true },
      orderBy: { id: 'asc' },
      skip: pageDemandee * taillePage,
      take: taillePage,
    });

    return {
      id,
      empreinteParticipants: raffle.empreinteParticipants,
      nombreParticipants: raffle.nombreParticipants,
      page: pageDemandee,
      taillePage,
      // Aucune donnée personnelle : uniquement des identifiants de
      // tickets, jamais le pseudo ni l'identifiant du porteur.
      participants: ordreCanonique(tickets.map((ticket) => ticket.id)),
    };
  }
}
