import { creerEmailBienvenue } from './welcome-email';

describe('e-mail de bienvenue', () => {
  it('rend le pseudo échappé et le même contenu fonctionnel en texte et HTML', () => {
    const message = creerEmailBienvenue('alice@example.com', '<Alice & Bob>');

    expect(message.text).toContain('Bonjour <Alice & Bob>,');
    expect(message.text).toContain(
      'Bienvenue sur SKKUP – Ton aventure commence ici !',
    );
    expect(message.html).toContain('Bonjour &lt;Alice &amp; Bob&gt;,');
    expect(message.html).toContain('<meta charset="UTF-8">');
    expect(message.html).toContain('alt="Logo SKKUP"');
    expect(message.html).toContain('align="left"');
    expect(message.html).toContain('text-align:left;color:#292333');
    expect(message.html).toContain('width="123" height="45"');
    expect(message.html).toContain('font-size:20px;line-height:1.25;');
    expect(message.html).toContain('margin:0 0 69px');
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
});
