import { Injectable } from '@nestjs/common';
import { fetchBeacon, HttpCachingChain, HttpChainClient } from 'drand-client';

export const DRAND_QUICKNET = Object.freeze({
  chainHash: '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971',
  publicKey:
    '83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a',
  genesisTimeSeconds: 1_692_803_367,
  periodSeconds: 3,
});

export const DELAI_SECURITE_BEACON_MS = 15 * 60 * 1000;

export interface BeaconVerifie {
  chainHash: string;
  round: string;
  randomness: string;
  signature: string;
}

export interface SourceBeacon {
  lireRonde(round: string): Promise<BeaconVerifie>;
}

export function programmerRondeDrand(
  dateCloture: Date,
  maintenant = new Date(),
): { round: string; scheduledAt: Date } {
  if (
    !Number.isFinite(dateCloture.getTime()) ||
    !Number.isFinite(maintenant.getTime())
  ) {
    throw new RangeError('Les dates du tirage doivent être valides.');
  }

  const cibleMs =
    Math.max(dateCloture.getTime(), maintenant.getTime()) +
    DELAI_SECURITE_BEACON_MS;
  const cibleSecondes = Math.ceil(cibleMs / 1000);
  const round =
    Math.floor(
      (cibleSecondes - DRAND_QUICKNET.genesisTimeSeconds) /
        DRAND_QUICKNET.periodSeconds,
    ) + 2;
  const scheduledAtSeconds =
    DRAND_QUICKNET.genesisTimeSeconds +
    (round - 1) * DRAND_QUICKNET.periodSeconds;

  if (round < 1 || !Number.isSafeInteger(round)) {
    throw new RangeError('La ronde drand calculée est hors limites.');
  }

  return {
    round: String(round),
    scheduledAt: new Date(scheduledAtSeconds * 1000),
  };
}

@Injectable()
export class DrandBeaconService implements SourceBeacon {
  async lireRonde(roundValue: string): Promise<BeaconVerifie> {
    const roundBigInt = BigInt(roundValue);
    if (roundBigInt < 1n || roundBigInt > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new RangeError('La ronde drand demandée est invalide.');
    }

    const round = Number(roundBigInt);
    const options = {
      disableBeaconVerification: false,
      noCache: true,
      chainVerificationParams: {
        chainHash: DRAND_QUICKNET.chainHash,
        publicKey: DRAND_QUICKNET.publicKey,
      },
    };
    const chain = new HttpCachingChain(
      `https://api.drand.sh/${DRAND_QUICKNET.chainHash}`,
      options,
    );
    const client = new HttpChainClient(chain, options);
    const beacon = await fetchBeacon(client, round);

    if (
      beacon.round !== round ||
      typeof beacon.randomness !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(beacon.randomness) ||
      typeof beacon.signature !== 'string' ||
      !/^[a-f0-9]{96}$/i.test(beacon.signature)
    ) {
      throw new Error('La preuve drand retournée est invalide.');
    }

    return {
      chainHash: DRAND_QUICKNET.chainHash,
      round: String(beacon.round),
      randomness: beacon.randomness.toLowerCase(),
      signature: beacon.signature.toLowerCase(),
    };
  }
}
