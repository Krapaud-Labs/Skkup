import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { RafflesService } from './raffles.service';
import { PrismaService } from '../prisma/prisma.service';
import { RaffleStatus } from '../../generated/prisma/enums';
import { DRAND_QUICKNET } from './drand-beacon';

// ─── Mise en place du module de test ─────────────────────────────────────────
describe('RafflesService', () => {
  const approvalBefore = process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
  const approvalStates = [undefined, 'false', 'true'] as const;
  let service: RafflesService;
  let prisma: {
    raffle: {
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
    };
    raffleLot: { deleteMany: jest.Mock };
    raffleTicket: { findMany: jest.Mock };
    raffleServerSeed: { findUnique: jest.Mock };
    raffleDrawParticipant: { findMany: jest.Mock };
    raffleWinner: { findUnique: jest.Mock; updateMany: jest.Mock };
    announcement: { create: jest.Mock; update: jest.Mock };
    contentAuditEvent: { create: jest.Mock };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  const raffleDeBase = {
    id: 'raffle-1',
    titre: 'Tirage hebdomadaire',
    description: 'Lots de la semaine',
    dateOuverture: new Date('2026-08-05T00:00:00.000Z'),
    dateTirage: new Date('2026-08-12T18:00:00.000Z'),
    statut: RaffleStatus.OUVERT,
    graineAleatoire: null as string | null,
    empreinteParticipants: null as string | null,
    nombreParticipants: null as number | null,
    resultatPublieAt: null as Date | null,
    lots: [
      {
        id: 'lot-a',
        nom: 'Casque gamer',
        valeurEstimee: '99.90',
        quantite: 1,
        fournisseur: 'Sponsor A',
      },
    ],
    _count: { tickets: 42 },
  };

  beforeEach(async () => {
    prisma = {
      raffle: {
        create: jest.fn().mockResolvedValue(raffleDeBase),
        update: jest.fn().mockResolvedValue(raffleDeBase),
        updateMany: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
      raffleLot: { deleteMany: jest.fn() },
      raffleTicket: { findMany: jest.fn().mockResolvedValue([]) },
      raffleServerSeed: {
        findUnique: jest.fn().mockResolvedValue({ seed: 'c'.repeat(64) }),
      },
      raffleDrawParticipant: { findMany: jest.fn().mockResolvedValue([]) },
      raffleWinner: { findUnique: jest.fn(), updateMany: jest.fn() },
      announcement: {
        create: jest.fn().mockResolvedValue({
          id: 'announcement-1',
          titre: 'Nouveau tirage',
          texte: 'Annonce du tirage',
          status: 'DRAFT',
          actif: false,
          debutAt: raffleDeBase.dateOuverture,
          finAt: raffleDeBase.dateTirage,
        }),
        update: jest.fn().mockResolvedValue({
          id: 'announcement-1',
          titre: 'Nouveau tirage',
          texte: 'Annonce du tirage',
          status: 'PUBLISHED',
          actif: true,
          debutAt: raffleDeBase.dateOuverture,
          finAt: raffleDeBase.dateTirage,
        }),
      },
      contentAuditEvent: { create: jest.fn() },
      $queryRaw: jest.fn(),
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };

    const module = await Test.createTestingModule({
      providers: [RafflesService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get(RafflesService);
  });

  afterAll(() => {
    if (approvalBefore === undefined)
      delete process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
    else process.env.SKKUP_LEGAL_RAFFLE_APPROVED = approvalBefore;
  });

  describe('cloturerRemise', () => {
    it('enregistre explicitement une remise après le tirage', async () => {
      prisma.raffleWinner.findUnique.mockResolvedValue({
        id: 'winner-1',
        remiseClotureeAt: null,
        raffle: { statut: RaffleStatus.TIRE },
      });
      prisma.raffleWinner.updateMany.mockResolvedValue({ count: 1 });

      const resultat = await service.cloturerRemise('winner-1', 'admin-1');

      expect(resultat.id).toBe('winner-1');
      expect(resultat.remiseClotureeAt).toBeInstanceOf(Date);
      expect(prisma.raffleWinner.updateMany).toHaveBeenCalledWith({
        where: { id: 'winner-1', remiseClotureeAt: null },
        data: {
          remiseClotureeAt: resultat.remiseClotureeAt,
          remiseClotureeParId: 'admin-1',
        },
      });
    });

    it('refuse la clôture avant que le tirage soit effectué', async () => {
      prisma.raffleWinner.findUnique.mockResolvedValue({
        id: 'winner-1',
        remiseClotureeAt: null,
        raffle: { statut: RaffleStatus.OUVERT },
      });

      await expect(
        service.cloturerRemise('winner-1', 'admin-1'),
      ).rejects.toThrow(
        new ConflictException(
          'Delivery can only be closed after the raffle is drawn.',
        ),
      );
      expect(prisma.raffleWinner.updateMany).not.toHaveBeenCalled();
    });
  });

  it.each(approvalStates)(
    'crée un tirage avec une configuration d’approbation %s',
    async (approvalState) => {
      if (approvalState === undefined)
        delete process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
      else process.env.SKKUP_LEGAL_RAFFLE_APPROVED = approvalState;

      const resultat = await service.creer(
        {
          titre: 'Tirage hebdomadaire',
          description: 'Lots de la semaine',
          dateOuverture: '2026-08-05T00:00:00.000Z',
          dateTirage: '2026-08-12T18:00:00.000Z',
          lots: [
            {
              nom: 'Lot',
              valeurEstimee: 10,
              quantite: 1,
              fournisseur: 'Partenaire',
            },
          ],
          engagementGraine: '0'.repeat(64),
        } as never,
        'admin-1',
      );

      expect(resultat).toEqual(raffleDeBase);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.raffle.create).toHaveBeenCalledTimes(1);
      expect(prisma.announcement.create).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['indisponible', 'signature invalide'])(
    'renvoie 409 et conserve EN_ATTENTE_BEACON si le beacon est %s',
    async (etatBeacon) => {
      const manifesteAt = new Date(Date.now() - 60_000);
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleDeBase,
        statut: RaffleStatus.EN_ATTENTE_BEACON,
        randomnessProtocolVersion: 'drand-quicknet-v1',
        drandRound: '13335',
        drandChainHash: DRAND_QUICKNET.chainHash,
        drandScheduledAt: new Date(Date.now() - 1_000),
        participantsFrozenAt: manifesteAt,
        empreinteParticipants: 'a'.repeat(64),
        nombreParticipants: 0,
        engagementGraine: 'b'.repeat(64),
      });
      const beacon = {
        lireRonde:
          etatBeacon === 'indisponible'
            ? jest.fn().mockRejectedValue(new Error('fetch failed'))
            : jest.fn().mockResolvedValue({
                chainHash: DRAND_QUICKNET.chainHash,
                round: '13335',
                randomness: 'c'.repeat(64),
                signature: 'invalid',
              }),
      };
      const serviceAvecBeacon = new RafflesService(
        prisma as never,
        undefined,
        beacon,
      );

      await expect(
        serviceAvecBeacon.tirer('raffle-1', 'admin-1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.raffle.updateMany).not.toHaveBeenCalled();
      expect(prisma.raffle.findUnique).toHaveBeenCalledTimes(2);
    },
  );

  it.each(approvalStates)(
    'ne suspend pas le contrôle d’un tirage selon le gate (%s)',
    async (approvalState) => {
      if (approvalState === undefined)
        delete process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
      else process.env.SKKUP_LEGAL_RAFFLE_APPROVED = approvalState;
      prisma.raffle.findUnique.mockResolvedValue({
        engagementGraine: '0'.repeat(64),
      });

      await expect(service.tirer('raffle-1', 'admin-1')).rejects.toThrow(
        new ConflictException(
          'Le tirage est déjà effectué, ou sa ronde drand fixe n’est pas encore disponible.',
        ),
      );
      expect(prisma.raffle.findUnique).toHaveBeenCalledTimes(2);
    },
  );

  // ─── GET /raffles ──────────────────────────────────────────────────────────
  describe('lister', () => {
    it.each(approvalStates)(
      'expose les tirages ouverts quel que soit le gate (%s)',
      async (approvalState) => {
        if (approvalState === undefined)
          delete process.env.SKKUP_LEGAL_RAFFLE_APPROVED;
        else process.env.SKKUP_LEGAL_RAFFLE_APPROVED = approvalState;
        prisma.raffle.findMany.mockResolvedValue([
          { ...raffleDeBase, statut: RaffleStatus.OUVERT },
          { ...raffleDeBase, id: 'drawn', statut: RaffleStatus.TIRE },
        ]);

        const resultat = await service.lister();

        expect(resultat.map(({ id }) => id)).toEqual(['raffle-1', 'drawn']);
      },
    );

    it('renvoie les tirages avec leurs lots et le nombre de tickets', async () => {
      prisma.raffle.findMany.mockResolvedValue([raffleDeBase]);

      const resultat = await service.lister();

      expect(resultat).toHaveLength(1);
      expect(resultat[0]).toMatchObject({
        id: 'raffle-1',
        statut: RaffleStatus.OUVERT,
        ticketsDistribues: 42,
      });
      expect(resultat[0].lots).toHaveLength(1);
    });

    it("n'expose jamais la graine dans la liste", async () => {
      prisma.raffle.findMany.mockResolvedValue([
        { ...raffleDeBase, graineAleatoire: 'graine-secrete' },
      ]);

      const [premier] = await service.lister();

      expect(premier).not.toHaveProperty('graineAleatoire');
    });
  });

  // ─── GET /raffles/:id ──────────────────────────────────────────────────────
  describe('detail', () => {
    it('renvoie le détail du tirage demandé', async () => {
      prisma.raffle.findUnique.mockResolvedValue(raffleDeBase);

      const resultat = await service.detail('raffle-1');

      expect(resultat).toMatchObject({
        id: 'raffle-1',
        titre: 'Tirage hebdomadaire',
        ticketsDistribues: 42,
      });
    });

    it('renvoie 404 pour un tirage inconnu', async () => {
      prisma.raffle.findUnique.mockResolvedValue(null);

      await expect(service.detail('inconnu')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('modifier', () => {
    it('refuse toute modification d un tirage dont le résultat est publié', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleDeBase,
        statut: RaffleStatus.TIRE,
        resultatPublieAt: new Date('2026-08-12T18:00:05.000Z'),
      });

      await expect(
        service.modifier('raffle-1', { titre: 'Tentative' }, 'admin-1'),
      ).rejects.toThrow('Published or closed raffles cannot be modified.');
    });

    it('refuse de déplacer la date après engagement de la ronde', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleDeBase,
        randomnessProtocolVersion: 'drand-quicknet-v1',
        _count: { tickets: 0 },
        participantsFrozenAt: null,
      });

      await expect(
        service.modifier(
          'raffle-1',
          { dateTirage: '2026-08-13T18:00:00.000Z' },
          'admin-1',
        ),
      ).rejects.toThrow('La date de tirage est immuable');
      expect(prisma.$queryRaw).toHaveBeenCalled();
      expect(prisma.raffle.update).not.toHaveBeenCalled();
    });

    it('refuse de modifier les lots après une participation', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleDeBase,
        _count: { tickets: 1 },
        participantsFrozenAt: null,
      });

      await expect(
        service.modifier(
          'raffle-1',
          {
            lots: [
              {
                nom: 'Autre lot',
                valeurEstimee: '10',
                quantite: 1,
                fournisseur: 'Fournisseur',
              },
            ],
          },
          'admin-1',
        ),
      ).rejects.toThrow('après la première participation');
      expect(prisma.$queryRaw).toHaveBeenCalled();
      expect(prisma.raffleLot.deleteMany).not.toHaveBeenCalled();
      expect(prisma.raffle.update).not.toHaveBeenCalled();
    });

    it('autorise les lots avant la première participation sous verrou', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleDeBase,
        _count: { tickets: 0 },
        participantsFrozenAt: null,
      });

      await service.modifier(
        'raffle-1',
        {
          lots: [
            {
              nom: 'Autre lot',
              valeurEstimee: '10',
              quantite: 1,
              fournisseur: 'Fournisseur',
            },
          ],
        },
        'admin-1',
      );

      expect(prisma.$queryRaw).toHaveBeenCalled();
      expect(prisma.raffleLot.deleteMany).toHaveBeenCalledWith({
        where: { raffleId: 'raffle-1' },
      });
      expect(prisma.raffle.update).toHaveBeenCalled();
    });
  });

  // ─── GET /raffles/:id/result ───────────────────────────────────────────────
  describe('resultat', () => {
    const raffleTire = {
      ...raffleDeBase,
      statut: RaffleStatus.TIRE,
      graineAleatoire: 'a'.repeat(64),
      empreinteParticipants: 'b'.repeat(64),
      nombreParticipants: 42,
      resultatPublieAt: new Date('2026-08-12T18:00:05.000Z'),
      winners: [
        {
          id: 'winner-1',
          ticketId: 'ticket-7',
          lot: { id: 'lot-a', nom: 'Casque gamer' },
        },
      ],
    };

    it('renvoie les gagnants et la graine une fois le tirage effectué', async () => {
      prisma.raffle.findUnique.mockResolvedValue(raffleTire);
      prisma.raffleServerSeed.findUnique.mockResolvedValue({
        seed: 'c'.repeat(64),
      });

      const resultat = await service.resultat('raffle-1');

      expect(resultat.graineAleatoire).toBe('a'.repeat(64));
      expect(resultat.graineServeurRevelee).toBe('c'.repeat(64));
      expect(resultat.gagnants).toEqual([
        {
          lotId: 'lot-a',
          lotNom: 'Casque gamer',
          ticketId: 'ticket-7',
          pseudo: null,
        },
      ]);
    });

    it("ne publie pas l'identité des gagnants sans consentement enregistré", async () => {
      prisma.raffle.findUnique.mockResolvedValue(raffleTire);

      const resultat = await service.resultat('raffle-1');

      expect(resultat.gagnants[0]).not.toHaveProperty('userId');
      expect(resultat.gagnants[0]).not.toHaveProperty('email');
      expect(resultat.gagnants[0].pseudo).toBeNull();
    });

    it('refuse de publier le résultat tant que le tirage est ouvert', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleTire,
        statut: RaffleStatus.OUVERT,
      });

      await expect(service.resultat('raffle-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('refuse de publier le résultat tant que le tirage est seulement clôturé', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleTire,
        statut: RaffleStatus.EN_ATTENTE_BEACON,
        participantsFrozenAt: null,
      });

      await expect(service.resultat('raffle-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('renvoie 404 pour un tirage inconnu', async () => {
      prisma.raffle.findUnique.mockResolvedValue(null);

      await expect(service.resultat('inconnu')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it("publie le matériel d'audit de la liste des participants", async () => {
      prisma.raffle.findUnique.mockResolvedValue(raffleTire);

      const resultat = await service.resultat('raffle-1');

      expect(resultat.empreinteParticipants).toBe('b'.repeat(64));
      expect(resultat.nombreParticipants).toBe(42);
    });

    it('masque graine, empreinte et gagnants après 366 jours', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleTire,
        resultatPublieAt: new Date(Date.now() - 366 * 24 * 60 * 60 * 1000),
      });
      const resultat = await service.resultat('raffle-1');
      expect(resultat).not.toHaveProperty('graineAleatoire');
      expect(resultat.empreinteParticipants).toBeNull();
      expect(resultat.nombreParticipants).toBeNull();
      expect(resultat.gagnants).toEqual([]);
    });

    it('conserve le matériel avant 12 mois sans publier de pseudo', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleTire,
        resultatPublieAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      });
      const resultat = await service.resultat('raffle-1');
      expect(resultat.graineAleatoire).toBe('a'.repeat(64));
      expect(resultat.empreinteParticipants).toBe('b'.repeat(64));
      expect(resultat.gagnants[0].pseudo).toBeNull();
    });

    it('masque le matériel de tirage si la date de publication manque', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleTire,
        resultatPublieAt: null,
      });
      const resultat = await service.resultat('raffle-1');
      expect(resultat).not.toHaveProperty('graineAleatoire');
      expect(resultat.empreinteParticipants).toBeNull();
      expect(resultat.gagnants).toEqual([]);
    });
  });

  // ─── GET /raffles/:id/participants ─────────────────────────────────────────
  describe('participants', () => {
    const raffleTire = {
      id: 'raffle-1',
      statut: RaffleStatus.TIRE,
      resultatPublieAt: new Date('2026-08-12T18:00:05.000Z'),
      participantsFrozenAt: new Date('2026-08-12T18:00:00.000Z'),
      empreinteParticipants: 'b'.repeat(64),
      nombreParticipants: 3,
    };

    it("renvoie la liste ordonnée des tickets et l'empreinte publiée", async () => {
      prisma.raffle.findUnique.mockResolvedValue(raffleTire);
      prisma.raffleDrawParticipant.findMany.mockResolvedValue([
        { ticketId: 'ticket-1' },
        { ticketId: 'ticket-2' },
        { ticketId: 'ticket-3' },
      ]);

      const resultat = await service.participants('raffle-1');

      expect(resultat.participants).toEqual([
        'ticket-1',
        'ticket-2',
        'ticket-3',
      ]);
      expect(resultat.empreinteParticipants).toBe('b'.repeat(64));
      expect(resultat.nombreParticipants).toBe(3);
    });

    it("n'expose aucune identité derrière les tickets", async () => {
      prisma.raffle.findUnique.mockResolvedValue(raffleTire);
      prisma.raffleDrawParticipant.findMany.mockResolvedValue([
        { ticketId: 'ticket-1' },
      ]);

      await service.participants('raffle-1');

      expect(prisma.raffleDrawParticipant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ select: { ticketId: true } }),
      );
    });

    it('masque la liste sans date fiable ou après 12 mois', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleTire,
        resultatPublieAt: null,
      });
      expect((await service.participants('raffle-1')).participants).toEqual([]);
      expect(prisma.raffleDrawParticipant.findMany).not.toHaveBeenCalled();
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleTire,
        resultatPublieAt: new Date(Date.now() - 366 * 24 * 60 * 60 * 1000),
      });
      expect((await service.participants('raffle-1')).participants).toEqual([]);
    });

    it('refuse de publier la liste avant le tirage', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleTire,
        statut: RaffleStatus.OUVERT,
      });

      await expect(service.participants('raffle-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.raffleTicket.findMany).not.toHaveBeenCalled();
    });

    it('refuse de publier la liste sur un tirage seulement clôturé', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleTire,
        statut: RaffleStatus.EN_ATTENTE_BEACON,
        participantsFrozenAt: null,
      });

      await expect(service.participants('raffle-1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('publie le manifeste dès son gel, avant la réponse drand', async () => {
      prisma.raffle.findUnique.mockResolvedValue({
        ...raffleTire,
        statut: RaffleStatus.EN_ATTENTE_BEACON,
        resultatPublieAt: null,
        engagementGraine: 'a'.repeat(64),
        drandRound: '123',
      });
      prisma.raffleDrawParticipant.findMany.mockResolvedValue([
        { ticketId: 'ticket-1' },
      ]);

      const resultat = await service.participants('raffle-1');

      expect(resultat.participants).toEqual(['ticket-1']);
      expect(resultat.empreinteParticipants).toBe('b'.repeat(64));
      expect(resultat.drandRound).toBe('123');
    });

    it('renvoie 404 pour un tirage inconnu', async () => {
      prisma.raffle.findUnique.mockResolvedValue(null);

      await expect(service.participants('inconnu')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('borne la taille de page demandée', async () => {
      prisma.raffle.findUnique.mockResolvedValue(raffleTire);
      prisma.raffleDrawParticipant.findMany.mockResolvedValue([]);

      const resultat = await service.participants('raffle-1', 0, 1_000_000);

      expect(resultat.taillePage).toBe(2000);
      expect(prisma.raffleDrawParticipant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 2000 }),
      );
    });

    it('neutralise une pagination négative ou fractionnaire', async () => {
      prisma.raffle.findUnique.mockResolvedValue(raffleTire);
      prisma.raffleDrawParticipant.findMany.mockResolvedValue([]);

      const resultat = await service.participants('raffle-1', -5, -10);

      expect(resultat.page).toBe(0);
      expect(resultat.taillePage).toBe(1);
      expect(prisma.raffleDrawParticipant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 1 }),
      );
    });

    it('applique le décalage de page demandé', async () => {
      prisma.raffle.findUnique.mockResolvedValue(raffleTire);
      prisma.raffleDrawParticipant.findMany.mockResolvedValue([]);

      await service.participants('raffle-1', 2, 100);

      expect(prisma.raffleDrawParticipant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 200, take: 100 }),
      );
    });
  });
});
