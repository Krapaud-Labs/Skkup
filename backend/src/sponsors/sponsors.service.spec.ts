import { NotFoundException } from '@nestjs/common';
import { SponsorsService } from './sponsors.service';

describe('SponsorsService', () => {
  const prisma = {
    sponsor: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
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
    prisma.sponsor.findMany.mockResolvedValue([
      {
        id: 's1',
        nom: 'Partenaire',
        logoUrl: null,
        siteUrl: 'https://partenaire.example',
      },
    ]);
    await expect(service.listerPublics()).resolves.toEqual([
      {
        id: 's1',
        nom: 'Partenaire',
        logoUrl: null,
        siteUrl: 'https://partenaire.example',
      },
    ]);
    expect(prisma.sponsor.findMany).toHaveBeenCalledWith({
      where: { publie: true },
      orderBy: { nom: 'asc' },
      select: { id: true, nom: true, logoUrl: true, siteUrl: true },
    });
  });

  it('crée les nouveaux partenaires en brouillon par défaut', async () => {
    prisma.sponsor.create.mockResolvedValue({
      id: 's2',
      nom: 'Nouveau',
      publie: false,
    });
    prisma.contentAuditEvent.create.mockResolvedValue({ id: 'audit' });
    await service.creer(
      { nom: 'Nouveau', siteUrl: 'https://partenaire.example' },
      'admin',
    );
    expect(prisma.sponsor.create).toHaveBeenCalledWith({
      data: {
        nom: 'Nouveau',
        siteUrl: 'https://partenaire.example',
        publie: false,
      },
      include: { _count: { select: { lots: true } } },
    });
  });

  it('refuse la modification d un sponsor absent', async () => {
    prisma.sponsor.findUnique.mockResolvedValue(null);
    await expect(
      service.modifier('absent', { actif: false }, 'admin'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuse la suppression d un partenaire absent', async () => {
    prisma.sponsor.findUnique.mockResolvedValue(null);
    await expect(service.supprimer('absent', 'admin')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.sponsor.delete).not.toHaveBeenCalled();
  });

  it('supprime le partenaire, conserve ses lots dissociés et journalise l action', async () => {
    prisma.sponsor.findUnique.mockResolvedValue({
      id: 's1',
      nom: 'Partenaire',
      _count: { lots: 2 },
    });
    prisma.sponsor.delete.mockResolvedValue({ id: 's1' });
    prisma.contentAuditEvent.create.mockResolvedValue({ id: 'audit' });

    await expect(service.supprimer('s1', 'admin')).resolves.toEqual({
      id: 's1',
      deleted: true,
      lotsDetached: 2,
    });

    expect(prisma.sponsor.delete).toHaveBeenCalledWith({ where: { id: 's1' } });
    expect(prisma.contentAuditEvent.create).toHaveBeenCalledWith({
      data: {
        actorId: 'admin',
        action: 'SPONSOR_DELETED',
        entityType: 'Sponsor',
        entityId: 's1',
        metadata: { nom: 'Partenaire', lotsDissocies: 2 },
      },
    });
  });

  it('date la désactivation et efface cette date à la réactivation', async () => {
    prisma.sponsor.findUnique.mockResolvedValue({ id: 's1', actif: true });
    prisma.sponsor.update.mockResolvedValue({ id: 's1', actif: false });
    prisma.contentAuditEvent.create.mockResolvedValue({ id: 'audit' });
    await service.modifier('s1', { actif: false }, 'admin');
    const calls = prisma.sponsor.update.mock.calls as unknown as Array<
      [{ data: Record<string, unknown> }, unknown]
    >;
    const data = calls[0][0].data;
    expect(data.actif).toBe(false);
    expect(data.deactivatedAt).toBeInstanceOf(Date);

    prisma.sponsor.findUnique.mockResolvedValue({ id: 's1', actif: false });
    await service.modifier('s1', { actif: true }, 'admin');
    expect(calls[1][0].data).toMatchObject({
      actif: true,
      deactivatedAt: null,
    });
  });

  it('conserve la date de désactivation si le sponsor reste inactif', async () => {
    const deactivatedAt = new Date('2026-01-01T00:00:00.000Z');
    prisma.sponsor.findUnique.mockResolvedValue({
      id: 's1',
      actif: false,
      deactivatedAt,
    });
    prisma.sponsor.update.mockResolvedValue({
      id: 's1',
      actif: false,
      deactivatedAt,
    });
    prisma.contentAuditEvent.create.mockResolvedValue({ id: 'audit' });
    await service.modifier('s1', { actif: false, nom: 'Renommé' }, 'admin');
    const calls = prisma.sponsor.update.mock.calls as unknown as Array<
      [{ data: Record<string, unknown> }, unknown]
    >;
    expect(calls[0][0].data).toMatchObject({
      actif: false,
      nom: 'Renommé',
    });
    expect(calls[0][0].data.deactivatedAt).toBeUndefined();
  });
});
