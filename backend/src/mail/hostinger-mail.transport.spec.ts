import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { HostingerMailTransport } from './hostinger-mail.transport';

describe('HostingerMailTransport', () => {
  const tokenBefore = process.env.HOSTINGER_MAIL_API_TOKEN;
  const mailboxBefore = process.env.HOSTINGER_MAIL_MAILBOX_RESOURCE_ID;

  afterEach(() => {
    jest.restoreAllMocks();
    if (tokenBefore === undefined) delete process.env.HOSTINGER_MAIL_API_TOKEN;
    else process.env.HOSTINGER_MAIL_API_TOKEN = tokenBefore;
    if (mailboxBefore === undefined)
      delete process.env.HOSTINGER_MAIL_MAILBOX_RESOURCE_ID;
    else process.env.HOSTINGER_MAIL_MAILBOX_RESOURCE_ID = mailboxBefore;
  });

  const message = {
    to: 'alice@example.com',
    subject: 'Vérification',
    text: 'Contenu',
    html: '<p>Contenu</p>',
  };

  it('signale une configuration absente au démarrage sans afficher ses valeurs', () => {
    process.env.HOSTINGER_MAIL_API_TOKEN = 'secret-token-de-test';
    delete process.env.HOSTINGER_MAIL_MAILBOX_RESOURCE_ID;
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const transport = new HostingerMailTransport();

    transport.onModuleInit();

    expect(warn).toHaveBeenCalledWith(
      'transactional_mail configuration_unavailable',
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain(
      'secret-token-de-test',
    );
  });

  it('reste désactivé sans configuration et ne lance pas de requête', async () => {
    delete process.env.HOSTINGER_MAIL_API_TOKEN;
    delete process.env.HOSTINGER_MAIL_MAILBOX_RESOURCE_ID;
    const fetch = jest.spyOn(globalThis, 'fetch');
    const transport = new HostingerMailTransport();
    await expect(transport.send(message)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('utilise le mailboxResourceId, Bearer et display_name sans inventer From/Reply-To', async () => {
    process.env.HOSTINGER_MAIL_API_TOKEN = 'test-token-ne-jamais-journaliser';
    process.env.HOSTINGER_MAIL_MAILBOX_RESOURCE_ID = 'mailbox/qa';
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }));
    const transport = new HostingerMailTransport();
    await transport.send(message);

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, request] = fetch.mock.calls[0];
    expect(url).toBe(
      'https://api.mail.hostinger.com/api/v1/mailboxes/mailbox%2Fqa/send',
    );
    expect(request?.headers).toMatchObject({
      Authorization: 'Bearer test-token-ne-jamais-journaliser',
      'Content-Type': 'application/json',
    });
    expect(typeof request?.body).toBe('string');
    const body = typeof request?.body === 'string' ? request.body : '{}';
    const payload = JSON.parse(body) as Record<string, unknown>;
    expect(payload).toEqual({
      to: ['alice@example.com'],
      display_name: 'Skkup',
      subject: 'Vérification',
      text: 'Contenu',
      html: '<p>Contenu</p>',
    });
    expect(payload).not.toHaveProperty('from');
    expect(payload).not.toHaveProperty('reply_to');
  });

  it('neutralise les erreurs API au lieu de renvoyer le contenu Hostinger', async () => {
    process.env.HOSTINGER_MAIL_API_TOKEN = 'test-token';
    process.env.HOSTINGER_MAIL_MAILBOX_RESOURCE_ID = 'mailbox-qa';
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response('secret provider detail', { status: 403 }),
      );
    const transport = new HostingerMailTransport();
    await expect(transport.send(message)).rejects.toEqual(
      new ServiceUnavailableException('Service indisponible.'),
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('annule une requête qui dépasse le délai configuré et masque son erreur', async () => {
    process.env.HOSTINGER_MAIL_API_TOKEN = 'test-token';
    process.env.HOSTINGER_MAIL_MAILBOX_RESOURCE_ID = 'mailbox-qa';
    const fetch = jest.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, request) =>
        new Promise((_resolve, reject) => {
          request?.signal?.addEventListener(
            'abort',
            () => reject(new Error('private timeout detail')),
            { once: true },
          );
        }),
    );
    const transport = new HostingerMailTransport();
    Object.defineProperty(transport, 'timeoutMs', { value: 1 });
    await expect(transport.send(message)).rejects.toEqual(
      new ServiceUnavailableException('Service indisponible.'),
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
