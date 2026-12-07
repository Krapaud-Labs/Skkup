export const TRANSACTIONAL_MAIL = Symbol('TRANSACTIONAL_MAIL');

export interface TransactionalMailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Envoi transactionnel via la mailbox Hostinger configurée côté serveur. */
export interface TransactionalMailPort {
  send(message: TransactionalMailMessage): Promise<void>;
}
