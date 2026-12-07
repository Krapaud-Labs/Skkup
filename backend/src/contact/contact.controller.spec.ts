import { ServiceUnavailableException } from '@nestjs/common';
import { ContactController } from './contact.controller';
import type { TransactionalMailPort } from '../mail/transactional-mail.port';

describe('ContactController', () => {
  it('adresse les messages à la boîte contact fixe', async () => {
    const send = jest.fn().mockResolvedValue(undefined);
    const mail: TransactionalMailPort = { send };
    const controller = new ContactController(mail);
    const result = await controller.envoyer({
      name: 'Alice',
      email: 'alice@example.com',
      subject: 'Question',
      message: 'Bonjour, ceci est mon message.',
    });
    expect(result).toEqual({ accepte: true });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'contact@skkup.fr',
        subject: '[Formulaire Skkup] Question',
      }),
    );
  });

  it('renvoie une erreur générique et ne convertit pas un échec en succès', async () => {
    const mail: TransactionalMailPort = {
      send: jest.fn().mockRejectedValue(new Error('private transport detail')),
    };
    const controller = new ContactController(mail);
    await expect(
      controller.envoyer({
        name: 'Alice',
        email: 'alice@example.com',
        subject: 'Question',
        message: 'Texte privé à transmettre.',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
