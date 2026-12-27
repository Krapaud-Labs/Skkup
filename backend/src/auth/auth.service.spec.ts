import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { SessionRevocationService } from './session-revocation.service';
import { RealtimeService } from '../realtime/realtime.service';
import { Prisma } from '../../generated/prisma/client';
import { DOCUMENTS_LEGAUX_INSCRIPTION } from './legal-documents';

// ─── Mise en place du module de test ─────────────────────────────────────────
describe('AuthService', () => {
  let authService: AuthService;
  interface UtilisateurFake {
    id: string;
    email: string;
    pseudo: string;
    passwordHash?: string;
    codeParrainage?: string;
    actif?: boolean;
  }

  let prisma: {
    authSession: { create: jest.Mock; updateMany: jest.Mock };
    user: {
      findUnique: jest.Mock<Promise<UtilisateurFake | null>, [unknown]>;
      create: jest.Mock<
        Promise<UtilisateurFake>,
        [
          {
            data: {
              passwordHash: string;
              codeParrainage?: string;
              cguVersion?: string;
              cguAcceptedAt?: Date;
              reglementVersion?: string;
              reglementAcceptedAt?: Date;
              attestationAgeResidenceVersion?: string;
              attestationAgeResidenceAt?: Date;
            };
          },
        ]
      >;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      authSession: {
        create: jest.fn().mockResolvedValue(undefined),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        findUnique: jest.fn<Promise<UtilisateurFake | null>, [unknown]>(),
        create: jest.fn<
          Promise<UtilisateurFake>,
          [{ data: { passwordHash: string } }]
        >(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };

    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: JwtService,
          useValue: { sign: jest.fn().mockReturnValue('jeton-signe') },
        },
        {
          provide: SessionRevocationService,
          useValue: { revoquer: jest.fn() },
        },
        {
          provide: RealtimeService,
          useValue: { notifierNombreUtilisateurs: jest.fn() },
        },
      ],
    }).compile();

    authService = module.get(AuthService);
  });

  // ─── Cas de test : register ────────────────────────────────────────────────
  it("refuse l'inscription si l'une des trois déclarations requises manque", async () => {
    await expect(
      authService.register({
        email: 'sans-reglement@example.com',
        motDePasse: 'motdepasse123',
        pseudo: 'SansReglement',
        accepteCgu: true,
        accepteReglement: false,
        attesteMajoriteResidence: true,
      }),
    ).rejects.toThrow(
      new BadRequestException(
        'Les CGU et le règlement doivent être acceptés, et l’attestation de majorité et de résidence doit être confirmée.',
      ),
    );
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("renvoie un message générique en cas de conflit d'unicité", async () => {
    prisma.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      authService.register({
        email: 'existe@example.com',
        motDePasse: 'motdepasse123',
        pseudo: 'Existant',
        accepteCgu: true,
        accepteReglement: true,
        attesteMajoriteResidence: true,
      }),
    ).rejects.toThrow(
      new ConflictException('Inscription impossible avec ces informations.'),
    );
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('masque une erreur interne de base de données', async () => {
    const erreur = new Error('Base indisponible');
    prisma.user.create.mockRejectedValue(erreur);

    await expect(
      authService.register({
        email: 'nouveau@example.com',
        motDePasse: 'motdepasse123',
        pseudo: 'Nouveau',
        accepteCgu: true,
        accepteReglement: true,
        attesteMajoriteResidence: true,
      }),
    ).rejects.toThrow('Internal server error.');
  });

  it('hache le mot de passe et crée le compte', async () => {
    prisma.user.create.mockResolvedValue({
      id: 'user-2',
      email: 'nouveau@example.com',
      pseudo: 'Nouveau',
      codeParrainage: 'ABCDEF123456',
    });

    const resultat = await authService.register({
      email: 'nouveau@example.com',
      motDePasse: 'motdepasse123',
      pseudo: 'Nouveau',
      accepteCgu: true,
      accepteReglement: true,
      attesteMajoriteResidence: true,
    });

    const donneesCreation = prisma.user.create.mock.calls[0][0].data;
    expect(donneesCreation.passwordHash).not.toBe('motdepasse123');
    expect(
      await bcrypt.compare('motdepasse123', donneesCreation.passwordHash),
    ).toBe(true);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(donneesCreation.codeParrainage).toMatch(/^[A-F0-9]{12}$/);
    expect(donneesCreation).toMatchObject({
      cguVersion: DOCUMENTS_LEGAUX_INSCRIPTION.cgu.version,
      reglementVersion: DOCUMENTS_LEGAUX_INSCRIPTION.reglement.version,
      attestationAgeResidenceVersion:
        DOCUMENTS_LEGAUX_INSCRIPTION.reglement.version,
    });
    expect(donneesCreation.cguAcceptedAt).toBeInstanceOf(Date);
    expect(donneesCreation.reglementAcceptedAt).toBe(
      donneesCreation.cguAcceptedAt,
    );
    expect(donneesCreation.attestationAgeResidenceAt).toBe(
      donneesCreation.cguAcceptedAt,
    );
    expect(resultat).toEqual({
      accessToken: 'jeton-signe',
      pseudo: 'Nouveau',
      codeParrainage: 'ABCDEF123456',
      emailVerificationSent: false,
    });
    const creationAppel = prisma.authSession.create.mock
      .calls[0] as unknown as [
      { data: { userId: string; id: string; sessionVersion: number } },
    ];
    expect(creationAppel[0].data).toMatchObject({
      userId: 'user-2',
      sessionVersion: 0,
    });
    expect(creationAppel[0].data.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  // ─── Cas de test : login ───────────────────────────────────────────────────
  it("refuse la connexion si l'utilisateur n'existe pas", async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      authService.login({
        email: 'inconnu@example.com',
        motDePasse: 'peu importe',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('refuse la connexion si le mot de passe est incorrect', async () => {
    const passwordHash = await bcrypt.hash('bonmotdepasse', 12);
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-3',
      email: 'test@example.com',
      pseudo: 'Testeur',
      passwordHash,
    });

    await expect(
      authService.login({
        email: 'test@example.com',
        motDePasse: 'mauvaismotdepasse',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('retourne le jeton et le pseudo si les identifiants sont valides', async () => {
    const passwordHash = await bcrypt.hash('bonmotdepasse', 12);
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-4',
      email: 'test@example.com',
      pseudo: 'Testeur',
      passwordHash,
    });

    const resultat = await authService.login({
      email: 'test@example.com',
      motDePasse: 'bonmotdepasse',
    });

    expect(resultat).toEqual({ accessToken: 'jeton-signe', pseudo: 'Testeur' });
    expect(prisma.user.updateMany).toHaveBeenCalledTimes(1);
    const activityCalls = prisma.user.updateMany.mock.calls as unknown as Array<
      [
        {
          where: { id: string; actif: boolean };
          data: { derniereVisiteAt: Date; retentionNoticeSentAt: null };
        },
      ]
    >;
    const activityCall = activityCalls[0][0];
    expect(activityCall.where).toEqual({ id: 'user-4', actif: true });
    expect(activityCall.data.derniereVisiteAt).toBeInstanceOf(Date);
    expect(activityCall.data.retentionNoticeSentAt).toBeNull();
  });

  it('révoque uniquement le sid courant et notifie ses sockets', async () => {
    const revoquerSession = jest.fn();
    const service = new AuthService(
      prisma as unknown as PrismaService,
      { sign: jest.fn() } as unknown as JwtService,
      { revoquerSession } as unknown as SessionRevocationService,
    );

    await service.deconnecter('user-1', 'sid-a');

    const revocationAppel = prisma.authSession.updateMany.mock
      .calls[0] as unknown as [
      {
        where: { id: string; userId: string; revokedAt: null };
        data: { revokedAt: Date };
      },
    ];
    expect(revocationAppel[0].where).toEqual({
      id: 'sid-a',
      userId: 'user-1',
      revokedAt: null,
    });
    expect(revocationAppel[0].data.revokedAt).toBeInstanceOf(Date);
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(revoquerSession).toHaveBeenCalledWith('user-1', 'sid-a');
  });
});
