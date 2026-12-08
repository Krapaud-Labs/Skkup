import { ForbiddenException, Injectable } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { Role } from '../../../generated/prisma/enums';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtAuthGuard } from './jwt-auth.guard';

type RequeteAuthentifiee = Request & { user?: { userId?: string } };

/** Autorise l'espace d'achat Viewer aux comptes Viewer et Admin uniquement. */
@Injectable()
export class ShopAccessGuard extends JwtAuthGuard {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const authentifie = await super.canActivate(context);
    if (!authentifie) return false;

    const requete = context.switchToHttp().getRequest<RequeteAuthentifiee>();
    const userId = requete.user?.userId;
    if (!userId) throw new ForbiddenException('Accès boutique requis.');

    const compte = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    if (
      !compte ||
      (compte.role !== Role.VIEWER && compte.role !== Role.ADMIN)
    ) {
      throw new ForbiddenException('Accès boutique requis.');
    }
    return true;
  }
}
