import {
  DrandBeaconService,
  DRAND_QUICKNET,
  programmerRondeDrand,
} from './drand-beacon';

const officialBeacon = {
  round: 13335,
  randomness:
    'f4eb2e59448d155b1bc34337f2a4160ac5005429644ba61134779a8b8c6087b6',
  signature:
    'a38ab268d58c04ce2d22b8317e4b66ecda5fa8841c7215bf7733af8dbaed6c5e7d8d60b77817294a64b891f719bc1b40',
};

const info = {
  public_key: DRAND_QUICKNET.publicKey,
  period: 3,
  genesis_time: DRAND_QUICKNET.genesisTimeSeconds,
  hash: DRAND_QUICKNET.chainHash,
  groupHash: 'f477d5c89f21a17c863a7f937c6a6d15859414d2be09cd448d4279af331c5d3e',
  schemeID: 'bls-unchained-g1-rfc9380',
  metadata: { beaconID: 'quicknet' },
};

describe('drand quicknet', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('pins the official 192-hex public key and 32-byte chain hash', () => {
    expect(DRAND_QUICKNET.publicKey).toHaveLength(192);
    expect(DRAND_QUICKNET.chainHash).toHaveLength(64);
  });

  it('chooses a round strictly after close plus the safety margin', () => {
    const close = new Date('2026-08-12T10:00:00.000Z');
    const planned = programmerRondeDrand(
      close,
      new Date('2026-08-12T09:00:00.000Z'),
    );
    expect(planned.scheduledAt.getTime()).toBeGreaterThan(
      close.getTime() + 15 * 60 * 1000,
    );
  });

  it('returns a valid official quicknet sample after cryptographic verification', async () => {
    const fetchedUrls: string[] = [];
    global.fetch = jest.fn((input: RequestInfo | URL) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      fetchedUrls.push(url);
      const payload = url.includes('/info') ? info : officialBeacon;
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(payload),
      } as Response);
    });

    const beacon = await new DrandBeaconService().lireRonde('13335');

    expect(beacon).toEqual({
      chainHash: DRAND_QUICKNET.chainHash,
      round: '13335',
      randomness: officialBeacon.randomness,
      signature: officialBeacon.signature,
    });
    expect(fetchedUrls.some((url) => url.endsWith('/info'))).toBe(true);
    expect(fetchedUrls.some((url) => url.includes('/public/13335?'))).toBe(
      true,
    );
  });

  it('rejects a tampered signature instead of returning randomness', async () => {
    global.fetch = jest.fn((input: RequestInfo | URL) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      const payload = url.includes('/info')
        ? info
        : { ...officialBeacon, signature: '00'.repeat(48) };
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(payload),
      } as Response);
    });

    await expect(new DrandBeaconService().lireRonde('13335')).rejects.toThrow(
      'The beacon retrieved was not valid!',
    );
  });

  it('rejects a response for a different round and invalid round input', async () => {
    global.fetch = jest.fn((input: RequestInfo | URL) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      const payload = url.includes('/info')
        ? info
        : { ...officialBeacon, round: 13336 };
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(payload),
      } as Response);
    });

    await expect(new DrandBeaconService().lireRonde('13335')).rejects.toThrow();
    await expect(new DrandBeaconService().lireRonde('0')).rejects.toThrow(
      'La ronde drand demandée est invalide.',
    );
  });
});
