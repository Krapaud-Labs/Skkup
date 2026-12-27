import { creerEmailBienvenue } from './welcome-email';

describe('e-mail de bienvenue', () => {
  it('garde le même logo que le site et ne répète pas l’objet dans le corps', () => {
    const message = creerEmailBienvenue('alice@example.com', '<Alice & Bob>');

    expect(message.subject).toBe(
      'Bienvenue sur SKKUP : ton aventure commence ici !',
    );
    expect(message.subject).not.toContain('—');
    expect(message.text).toContain('Bonjour <Alice & Bob>,');
    expect(message.text).not.toContain('Bienvenue sur SKKUP');
    expect(message.text).not.toContain('—');
    expect(message.html).toContain('Bonjour &lt;Alice &amp; Bob&gt;,');
    expect(message.html).not.toContain('Bienvenue sur SKKUP');
    expect(message.html).not.toContain('—');
    expect(message.html).toContain(
      'https://skkup.fr/assets/brand/logos/skkup-wordmark-transparent.png',
    );
    expect(message.html).toContain('<meta charset="UTF-8">');
    expect(message.html).toContain('alt="Logo SKKUP"');
    expect(message.html).toContain('align="left"');
    expect(message.html).toContain('width="123" height="45"');
    expect(message.html).toContain('font-size:14px;line-height:1.65;');
    expect(message.html).toContain('valign="top" width="24"');
    expect(message.html).toContain(
      '<p style="margin:0 0 8px;color:#6428a8;"><strong>Ton temps de visionnage est désormais récompensé.',
    );
    expect(message.html).not.toContain('background:#f4f2f8');
    expect(message.html).not.toContain('background:#6428a8');
    expect(message.html).toContain(
      'https://chromewebstore.google.com/detail/skkup/ajececidgjfpacommefhibbcfoakopil',
    );
    for (const phrase of [
      'Ton inscription est confirmée !',
      'Ton temps de visionnage est désormais récompensé.',
      'Pense également à te connecter chaque jour',
      'Au fil de tes visionnages, accumule des points',
      'L’aventure ne fait que commencer',
      'Regarder, c’est déjà gagné.',
      '100 % gratuit',
    ]) {
      expect(message.text).toContain(phrase);
      expect(message.html).toContain(phrase);
    }
  });

  it('confirme les versions légales acceptées avec leurs liens conservables', () => {
    const message = creerEmailBienvenue('alice@example.com', 'Alice', {
      cguVersion:
        '2026-12-26-095119836b206137e95c3e1f7d776256fe256d410c2a8080fa8d2c91de61701c',
      cguAcceptedAt: new Date('2026-12-26T14:00:00.000Z'),
      reglementVersion:
        '2026-12-26-e6448fd7c57df57b56dc2b9fb7075c9251ecab1cff83553b7a26cfb5e1c575b0',
      reglementAcceptedAt: new Date('2026-12-26T14:00:00.000Z'),
    });

    expect(message.text).toContain(
      'Documents acceptés à l’inscription le 26 décembre 2026 à 15:00 :',
    );
    expect(message.text).toContain(
      'https://skkup.fr/conditions-generales/2026-12-26',
    );
    expect(message.text).toContain('https://skkup.fr/reglement/2026-12-26');
    expect(message.html).toContain(
      'https://skkup.fr/conditions-generales/2026-12-26',
    );
    expect(message.html).toContain('https://skkup.fr/reglement/2026-12-26');
  });

  it('ne confirme pas une version légale absente sur un ancien compte', () => {
    const message = creerEmailBienvenue('alice@example.com', 'Alice', {
      cguVersion: null,
      cguAcceptedAt: null,
      reglementVersion: null,
      reglementAcceptedAt: null,
    });

    expect(message.text).not.toContain('Documents acceptés à l’inscription');
    expect(message.html).not.toContain('Confirmation des documents acceptés');
  });
});
