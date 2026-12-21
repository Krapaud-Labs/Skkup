import { NotFoundException } from '@nestjs/common';
import { SponsorsService } from './sponsors.service';

describe('SponsorsService', () => {
  const prisma = {
    sponsor: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    contentAuditEvent: { create: jest.fn() },
  };
  const service = new SponsorsService(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it('liste les sponsors et le nombre de lots associés', async () => {
    prisma.sponsor.findMany.mockResolvedValue([
      { id: 's1', _count: { lots: 2 } },
    ]);
    await expect(service.lister()).resolves.toEqual([
      { id: 's1', _count: { lots: 2 } },
    ]);
  });

  it('ne retourne publiquement que les partenaires publiés', async () => {
    prisma.sponsor.findMany.mockResolvedValue([{ id: 's1', nom: 'Partenaire', logoUrl: null }]);
    await expect(service.listerPublics()).resolves.toEqual([
      { id: 's1', nom: 'Partenaire', logoUrl: null },
    ]);
    expect(prisma.sponsor.findMany).toHaveBeenCalledWith({
      where: { publie: true },
      orderBy: { nom: 'asc' },
      select: { id: true, nom: true, logoUrl: true },
    });
  });

  it('crée les nouveaux partenaires en brouillon par défaut', async () => {
    prisma.sponsor.create.mockResolvedValue({ id: 's2', nom: 'Nouveau', publie: false });
    prisma.contentAuditEvent.create.mockResolvedValue({ id: 'audit' });
    await service.creer({ nom: 'Nouveau' }, 'admin');
    expect(prisma.sponsor.create).toHaveBeenCalledWith({
      data: { nom: 'Nouveau', publie: false },
      include: { _count: { select: { lots: true } } },
    });
  });

  it('refuse la modification d un sponsor absent', async () => {
    prisma.sponsor.findUnique.mockResolvedValue(null);
    await expect(
      service.modifier('absent', { actif: false }, 'admin'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
