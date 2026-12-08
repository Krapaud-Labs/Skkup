import { afterEach, expect, test, vi } from "vitest";
import {
  ecouterNotificationsDashboard,
  publierNotificationDashboard,
} from "./dashboard-notifications";

afterEach(() => {
  vi.useRealTimers();
});

test("rejoue une notification récente publiée avant le montage de sa topbar", () => {
  vi.useFakeTimers();
  const firstUnmount = ecouterNotificationsDashboard(() => undefined);
  firstUnmount();

  publierNotificationDashboard("Visite confirmée", "+50 points", "success");
  const received: Array<{ id: string; title: string; message: string; type: "success" | "error" }> = [];
  const unsubscribe = ecouterNotificationsDashboard((notification) => {
    received.push(notification);
  });

  expect(received).toEqual([
    expect.objectContaining({
      title: "Visite confirmée",
      message: "+50 points",
      type: "success",
    }),
  ]);
  unsubscribe();
});

test("transmet deux erreurs identiques successives sans les supprimer", () => {
  const received: Array<{ id: string; title: string; message: string; type: "success" | "error" }> = [];
  const unsubscribe = ecouterNotificationsDashboard((notification) => received.push(notification));

  publierNotificationDashboard("Tirages", "Service indisponible", "error");
  publierNotificationDashboard("Tirages", "Service indisponible", "error");

  expect(received).toHaveLength(2);
  expect(received[0]).toMatchObject({ title: "Tirages", message: "Service indisponible", type: "error" });
  expect(received[1]).toMatchObject({ title: "Tirages", message: "Service indisponible", type: "error" });
  expect(received[0].id).not.toBe(received[1].id);
  unsubscribe();
});
