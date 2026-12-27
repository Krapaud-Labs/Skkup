import { BadRequestException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '../../generated/prisma/client';
import { AuthService } from './auth.service';
import type { TransactionalMailMessage } from '../mail/transactional-mail.port';

describe('parrainage à l’inscription', () => {
  const frontBefore = process.env.FRONTEND_PUBLIC_URL;
  beforeEach(() => {
    process.env.FRONTEND_PUBLIC_URL = 'http://localhost:3000';
  });
  afterAll(() => {
    if (frontBefore === undefined) delete process.env.FRONTEND_PUBLIC_URL;
    else process.env.FRONTEND_PUBLIC_URL = frontBefore;
  });

  function fixture(codeExists = true) {
    const parrain = {
      id: 'parrain-id',
      email: 'parrain@example.test',
      pseudo: '<Parrain>',
    };
    type PrismaFixture = {
      user: {
        findUnique: jest.Mock;
        create: jest.Mock;
        update: jest.Mock;
      };
      pointsTransaction: { create: jest.Mock };
      $transaction: jest.Mock;
      authSession: { create: jest.Mock };
      emailVerificationToken: { create: jest.Mock };
    };
    const prisma: PrismaFixture = {
      user: {
        findUnique: jest.fn().mockResolvedValue(codeExists ? parrain : null),
        create: jest.fn().mockResolvedValue({
          id: 'filleul-id',
          email: 'filleul@example.test',
          pseudo: '<Filleul>',
          codeParrainage: 'ABCDEF123456',
        }),
        update: jest.fn().mockResolvedValue({ soldePoints: 15 }),
      },
      pointsTransaction: { create: jest.fn().mockResolvedValue(undefined) },
      $transaction: jest.fn((callback: (tx: PrismaFixture) => unknown) =>
        callback(prisma),
      ),
      authSession: { create: jest.fn().mockResolvedValue(undefined) },
      emailVerificationToken: {
        create: jest.fn().mockResolvedValue(undefined),
      },
    };
    const mail = { send: jest.fn().mockResolvedValue(undefined) };
    const service = new AuthService(
      prisma as never,
      { sign: jest.fn().mockReturnValue('session') } as unknown as JwtService,
      { revoquer: jest.fn() } as never,
      undefined,
      mail,
    );
    return { service, prisma, mail, parrain };
  }

  const payload = {
    email: 'filleul@example.test',
    motDePasse: 'Motdepasse123!',
    pseudo: '<Filleul>',
    accepteCgu: true,
    accepteReglement: true,
    attesteMajoriteResidence: true,
    codeParrainage: 'abcdef123456',
  };

  it('associe une fois le filleul et notifie filleul/parrain sans transmettre les adresses entre eux', async () => {
    const { service, prisma, mail, parrain } = fixture();
    const result = await service.register(payload);

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { codeParrainage: 'ABCDEF123456' },
      select: { id: true, email: true, pseudo: true },
    });
    const creationCalls = prisma.user.create.mock.calls as unknown as Array<
      [{ data: { parrainId?: string; email: string } }]
    >;
    expect(creationCalls[0]?.[0].data).toMatchObject({
      parrainId: parrain.id,
      email: payload.email,
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: parrain.id },
      data: { soldePoints: { increment: 15 } },
    });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'filleul-id' },
      data: { soldePoints: { increment: 15 } },
    });
    expect(prisma.pointsTransaction.create).toHaveBeenCalledTimes(2);
    expect(prisma.pointsTransaction.create).toHaveBeenNthCalledWith(1, {
      data: { userId: parrain.id, type: 'REFERRAL_BONUS', montant: 15 },
    });
    expect(prisma.pointsTransaction.create).toHaveBeenNthCalledWith(2, {
      data: { userId: 'filleul-id', type: 'REFERRAL_BONUS', montant: 15 },
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ codeParrainage: 'ABCDEF123456' });
    expect(result.emailVerificationSent).toBe(true);
    const messages = (
      mail.send.mock.calls as unknown as Array<[TransactionalMailMessage]>
    ).map(([message]) => message);
    const referralMessages = messages.filter((message) =>
      message.subject.includes('parrainage'),
    );
    expect(referralMessages).toHaveLength(2);
    expect(referralMessages.map((message) => message.to)).toEqual([
      'filleul@example.test',
      'parrain@example.test',
    ]);
    expect(referralMessages[0].html).toContain('&lt;Parrain&gt;');
    expect(referralMessages[1].html).toContain('&lt;Filleul&gt;');
    expect(referralMessages[1].text).not.toContain('filleul@example.test');
    expect(
      referralMessages.every((message) => /15 points/i.test(message.text)),
    ).toBe(true);
  });

  it('refuse un code inconnu avant toute création ou envoi', async () => {
    const { service, prisma, mail } = fixture(false);
    await expect(service.register(payload)).rejects.toThrow(
      new BadRequestException('Code de parrainage invalide.'),
    );
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(mail.send).not.toHaveBeenCalled();
  });

  it('refuse l’auto-parrainage même avec un code valide', async () => {
    const { service, prisma } = fixture();
    await expect(
      service.register({ ...payload, email: 'PARRAIN@example.test' }),
    ).rejects.toThrow(new BadRequestException('Code de parrainage invalide.'));
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('une réinscription conflictuelle ne répète pas les notifications déjà déclenchées', async () => {
    const { service, prisma, mail } = fixture();
    await service.register(payload);
    prisma.user.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(service.register(payload)).rejects.toThrow(ConflictException);
    const messages = mail.send.mock.calls as unknown as Array<
      [TransactionalMailMessage]
    >;
    expect(
      messages.filter(([message]) => message.subject.includes('parrainage')),
    ).toHaveLength(2);
  });
});
