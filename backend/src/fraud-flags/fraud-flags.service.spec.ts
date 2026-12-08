import { NotFoundException } from '@nestjs/common';
import { FraudFlagStatus } from '../../generated/prisma/enums';
import { FraudFlagsService } from './fraud-flags.service';

describe('FraudFlagsService', () => {
  const prisma = {
    fraudFlag: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    contentAuditEvent: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    (callback: (tx: typeof prisma) => unknown) => callback(prisma),
  );
  const service = new FraudFlagsService(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it('filtre les signalements par statut', async () => {
    prisma.fraudFlag.findMany.mockResolvedValue([]);
    await expect(service.lister(FraudFlagStatus.OUVERTE)).resolves.toEqual([]);
    expect(prisma.fraudFlag.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { statut: FraudFlagStatus.OUVERTE } }),
    );
  });

  it('refuse la mise à jour d un signalement absent', async () => {
    prisma.fraudFlag.findUnique.mockResolvedValue(null);
    await expect(
      service.modifier('absent', { statut: FraudFlagStatus.EXAMINEE }, 'admin'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('met à jour le statut et écrit son audit dans la même transaction', async () => {
    const updated = { id: 'flag-1', statut: FraudFlagStatus.EXAMINEE };
    const maintenant = new Date('2026-11-30T12:00:00.000Z');
    jest.useFakeTimers().setSystemTime(maintenant);
    prisma.fraudFlag.findUnique.mockResolvedValue({ id: 'flag-1' });
    prisma.fraudFlag.update.mockResolvedValue(updated);
    prisma.contentAuditEvent.create.mockResolvedValue({ id: 'audit-1' });

    try {
      await expect(
        service.modifier(
          'flag-1',
          { statut: FraudFlagStatus.EXAMINEE, note: 'Motif vérifié' },
          'admin-1',
        ),
      ).resolves.toBe(updated);
    } finally {
      jest.useRealTimers();
    }

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.fraudFlag.update).toHaveBeenCalledWith({
      where: { id: 'flag-1' },
      data: {
        statut: FraudFlagStatus.EXAMINEE,
        examineeAt: maintenant,
      },
    });
    expect(prisma.contentAuditEvent.create).toHaveBeenCalledWith({
      data: {
        actorId: 'admin-1',
        action: 'FRAUD_FLAG_STATUS_UPDATED',
        entityType: 'FraudFlag',
        entityId: 'flag-1',
        metadata: { statut: FraudFlagStatus.EXAMINEE, note: 'Motif vérifié' },
      },
    });
  });

  it("propage l'échec de l'audit afin que la transaction annule le changement", async () => {
    const auditError = new Error('Écriture audit indisponible');
    prisma.fraudFlag.findUnique.mockResolvedValue({ id: 'flag-1' });
    prisma.fraudFlag.update.mockResolvedValue({
      id: 'flag-1',
      statut: FraudFlagStatus.EXAMINEE,
    });
    prisma.contentAuditEvent.create.mockRejectedValue(auditError);

    await expect(
      service.modifier(
        'flag-1',
        { statut: FraudFlagStatus.EXAMINEE },
        'admin-1',
      ),
    ).rejects.toBe(auditError);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.fraudFlag.update).toHaveBeenCalledTimes(1);
    expect(prisma.contentAuditEvent.create).toHaveBeenCalledTimes(1);
  });
});
