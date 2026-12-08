import { ConflictException } from '@nestjs/common';
import { AdminUsersService } from './admin-users.service';

describe('AdminUsersService', () => {
  const prisma = {
    user: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() },
    authSession: { updateMany: jest.fn() },
    contentAuditEvent: { create: jest.fn() },
  };
  let service: AdminUsersService;
  const sessionRevocation = { revoquer: jest.fn() };
  beforeEach(() => {
    jest.clearAllMocks();
    service = new AdminUsersService(
      prisma as never,
      sessionRevocation as never,
    );
  });

  it('empêche un administrateur de désactiver sa propre session', async () => {
    await expect(
      service.modifierStatut('a1', { actif: false }, 'a1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('inclut le solde points et les compteurs agrégés de tickets et cartes dans la liste', async () => {
    prisma.user.findMany.mockResolvedValue([
      {
        id: 'u1',
        soldePoints: 125,
        _count: { raffleTickets: 2, scratchCards: 3, watchSessions: 4 },
      },
    ]);

    await expect(service.lister()).resolves.toEqual([
      {
        id: 'u1',
        soldePoints: 125,
        _count: { raffleTickets: 2, scratchCards: 3, watchSessions: 4 },
      },
    ]);

    const findManyCall = prisma.user.findMany.mock.calls[0] as unknown as [
      {
        select: {
          soldePoints: boolean;
          _count: {
            select: {
              raffleTickets: boolean;
              scratchCards: boolean;
              watchSessions: boolean;
            };
          };
        };
      },
    ];
    expect(findManyCall[0].select.soldePoints).toBe(true);
    expect(findManyCall[0].select._count.select).toEqual({
      raffleTickets: true,
      scratchCards: true,
      watchSessions: true,
    });
  });

  it('invalide les sessions lors d’une désactivation et audite l’action', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      role: 'VIEWER',
      actif: true,
    });
    prisma.user.update.mockResolvedValue({
      id: 'u1',
      pseudo: 'User',
      role: 'VIEWER',
      actif: false,
    });
    const result = await service.modifierStatut('u1', { actif: false }, 'a1');
    expect(result.actif).toBe(false);
    const updateCall = prisma.user.update.mock.calls[0] as unknown as [
      { data: { actif: boolean; sessionVersion: { increment: number } } },
    ];
    expect(updateCall[0].data).toEqual({
      actif: false,
      sessionVersion: { increment: 1 },
    });
    expect(prisma.contentAuditEvent.create).toHaveBeenCalled();
    expect(sessionRevocation.revoquer).toHaveBeenCalledWith('u1');
    const revokeCall = prisma.authSession.updateMany.mock
      .calls[0] as unknown as [
      { where: { userId: string; revokedAt: null }; data: { revokedAt: Date } },
    ];
    expect(revokeCall[0].where).toEqual({ userId: 'u1', revokedAt: null });
    expect(revokeCall[0].data.revokedAt).toBeInstanceOf(Date);
  });
});
