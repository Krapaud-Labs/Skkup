import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { SessionRevocationService } from '../auth/session-revocation.service';

export interface AdminUsersSummary {
  total: number;
  actifs: number;
  desactives: number;
  nouveaux7Jours: number;
}

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessionRevocation: SessionRevocationService,
  ) {}

  async resume(): Promise<AdminUsersSummary> {
    const nouveauxDepuis = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [total, actifs, desactives, nouveaux7Jours] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { actif: true } }),
      this.prisma.user.count({ where: { actif: false } }),
      this.prisma.user.count({ where: { createdAt: { gte: nouveauxDepuis } } }),
    ]);
    return { total, actifs, desactives, nouveaux7Jours };
  }

  lister(search?: string) {
    const terme = search?.trim();
    return this.prisma.user.findMany({
      where: terme
        ? {
            OR: [
              { pseudo: { contains: terme, mode: 'insensitive' } },
              { email: { contains: terme, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        pseudo: true,
        email: true,
        role: true,
        actif: true,
        soldePoints: true,
        streakActuel: true,
        createdAt: true,
        _count: {
          select: {
            raffleTickets: true,
            scratchCards: true,
            watchSessions: true,
          },
        },
      },
    });
  }

  async detail(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        pseudo: true,
        email: true,
        role: true,
        actif: true,
        soldePoints: true,
        streakActuel: true,
        streakMax: true,
        derniereVisiteAt: true,
        createdAt: true,
        _count: {
          select: {
            raffleTickets: true,
            watchSessions: true,
            pointsTransactions: true,
          },
        },
      },
    });
    if (!user) throw new NotFoundException('Utilisateur introuvable.');
    return user;
  }

  async modifierStatut(id: string, dto: UpdateUserStatusDto, actorId: string) {
    if (id === actorId && !dto.actif)
      throw new ConflictException(
        'Un administrateur ne peut pas désactiver sa propre session.',
      );
    const current = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, actif: true },
    });
    if (!current) throw new NotFoundException('Utilisateur introuvable.');
    const user = await this.prisma.user.update({
      where: { id },
      data: {
        actif: dto.actif,
        ...(dto.actif ? {} : { sessionVersion: { increment: 1 } }),
      },
      select: { id: true, pseudo: true, role: true, actif: true },
    });
    if (!dto.actif) {
      await this.prisma.authSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await this.prisma.contentAuditEvent.create({
      data: {
        actorId,
        action: dto.actif ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
        entityType: 'User',
        entityId: id,
        metadata: { previousActif: current.actif, actif: dto.actif },
      },
    });
    if (!dto.actif) this.sessionRevocation.revoquer(id);
    return user;
  }

  historique(id: string) {
    return this.prisma.contentAuditEvent.findMany({
      where: { entityType: 'User', entityId: id },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        action: true,
        metadata: true,
        actorId: true,
        createdAt: true,
      },
    });
  }
}
