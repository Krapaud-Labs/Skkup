"use client";

import { useEffect, useRef, useState } from "react";
import { ecouterNotificationsDashboard, type DashboardNotification } from "@/lib/dashboard-notifications";

export function DashboardToastHost({ langue }: { langue: "fr" | "en" }) {
  const [queue, setQueue] = useState<DashboardNotification[]>([]);
  const notification = queue[0] ?? null;
  const notificationId = notification?.id;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubscribe = ecouterNotificationsDashboard((next) => {
      setQueue((current) => current.some(({ id }) => id === next.id) ? current : [...current, next]);
    });
    return () => {
      unsubscribe();
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, []);

  useEffect(() => {
    if (!notificationId) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setQueue((current) => current.slice(1));
      timer.current = null;
    }, 5000);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [notificationId]);

  if (!notification) return null;
  return (
    <div
      className={`skuup-viewer-notification-toast${notification.type === "error" ? " is-error" : " is-success"}`}
      data-placement="responsive"
      role={notification.type === "error" ? "alert" : "status"}
      aria-live={notification.type === "error" ? "assertive" : "polite"}
      aria-atomic="true"
    >
      <div className="skuup-dashboard-toast-copy">
        <strong>{notification.title}</strong>
        <span>{notification.message}</span>
      </div>
      <button
        type="button"
        className="skuup-dashboard-toast-dismiss"
        aria-label={langue === "en" ? "Dismiss notification" : "Fermer la notification"}
        onClick={() => {
          if (timer.current) clearTimeout(timer.current);
          timer.current = null;
          setQueue((current) => current.slice(1));
        }}
      >
        ×
      </button>
    </div>
  );
}
