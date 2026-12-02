import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { ShopAccessGuard } from './shop-access.guard';

describe('ShopAccessGuard', () => {
  let guard: ShopAccessGuard;
  let findUnique: jest.Mock;
  let superCanActivate: jest.SpyInstance;
  let request: { user?: { userId: string } };

  const context = () =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    request = { user: { userId: 'user-1' } };
    findUnique = jest.fn();
    guard = new ShopAccessGuard({
      user: { findUnique },
    } as unknown as PrismaService);
    superCanActivate = jest
      .spyOn(JwtAuthGuard.prototype, 'canActivate')
      .mockResolvedValue(true);
  });

  afterEach(() => superCanActivate.mockRestore());

  it.each(['VIEWER', 'ADMIN'] as const)(
    'autorise le rôle %s authentifié',
    async (role) => {
      findUnique.mockResolvedValue({ role });
      await expect(guard.canActivate(context())).resolves.toBe(true);
    },
  );

  it('refuse les autres rôles et les comptes supprimés', async () => {
    findUnique
      .mockResolvedValueOnce({ role: 'SERVICE' })
      .mockResolvedValueOnce(null);
    await expect(guard.canActivate(context())).rejects.toThrow(
      ForbiddenException,
    );
    await expect(guard.canActivate(context())).rejects.toThrow(
      ForbiddenException,
    );
  });
});
