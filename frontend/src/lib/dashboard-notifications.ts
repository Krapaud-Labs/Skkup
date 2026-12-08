export type DashboardNotification = {
  id: string;
  title: string;
  message: string;
  type: "success" | "error";
};

type DashboardNotificationListener = (notification: DashboardNotification) => void;
type DashboardRaffleStatusListener = () => void;

const listeners = new Set<DashboardNotificationListener>();
const raffleStatusListeners = new Set<DashboardRaffleStatusListener>();
const pendingNotifications: Array<{ notification: DashboardNotification; expiresAt: number }> = [];
let sequence = 0;

/** Publie une notification locale entre le dashboard et sa topbar. */
export function publierNotificationDashboard(
  title: string,
  message: string,
  type: DashboardNotification["type"] = "success",
): void {
  const now = Date.now();
  const notification: DashboardNotification = {
    id: `dashboard-action-${now}-${++sequence}`,
    title,
    message,
    type,
  };
  if (listeners.size === 0) {
    pendingNotifications.push({ notification, expiresAt: now + 5_000 });
    return;
  }
  listeners.forEach((listener) => listener(notification));
}

export function ecouterNotificationsDashboard(listener: DashboardNotificationListener): () => void {
  listeners.add(listener);
  const now = Date.now();
  const pending = pendingNotifications.splice(0, pendingNotifications.length);
  pending
    .filter(({ expiresAt }) => expiresAt > now)
    .forEach(({ notification }) => listener(notification));
  return () => listeners.delete(listener);
}

/** Relaye localement le statut de tirage reçu par la socket du Dashboard. */
export function publierStatutTirageDashboard(): void {
  raffleStatusListeners.forEach((listener) => listener());
}

export function ecouterStatutTirageDashboard(listener: DashboardRaffleStatusListener): () => void {
  raffleStatusListeners.add(listener);
  return () => raffleStatusListeners.delete(listener);
}
