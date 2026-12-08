"use client";

import { useCallback, useEffect, useRef } from "react";
import { connecterTempsReel } from "@/lib/temps-reel";
import type { Socket } from "socket.io-client";

const NO_SOCKET_EVENTS: readonly string[] = [];

export function useViewerDataFreshness(
  refreshData: () => Promise<boolean>,
  options: { enabled?: boolean; socketEvents?: readonly string[] } = {},
) {
  const enabled = options.enabled ?? true;
  const socketEvents = options.socketEvents ?? NO_SOCKET_EVENTS;
  const refreshRef = useRef(refreshData);
  const inFlight = useRef<Promise<boolean> | null>(null);

  useEffect(() => { refreshRef.current = refreshData; }, [refreshData]);

  const refreshNow = useCallback(() => {
    if (!enabled || document.visibilityState !== "visible") return Promise.resolve(false);
    if (inFlight.current) return inFlight.current;
    const request = refreshRef.current()
      .catch(() => false)
      .finally(() => { inFlight.current = null; });
    inFlight.current = request;
    return request;
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const socket: Socket | null = socketEvents.length ? connecterTempsReel() : null;
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void refreshNow();
    };
    socket?.on("connect", refreshIfVisible);
    socketEvents.forEach((event) => socket?.on(event, refreshIfVisible));
    window.addEventListener("focus", refreshIfVisible);
    window.addEventListener("online", refreshIfVisible);
    document.addEventListener("visibilitychange", refreshIfVisible);
    const timer = window.setInterval(refreshIfVisible, 30_000);
    void refreshNow();
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshIfVisible);
      window.removeEventListener("online", refreshIfVisible);
      document.removeEventListener("visibilitychange", refreshIfVisible);
      socket?.off("connect", refreshIfVisible);
      socketEvents.forEach((event) => socket?.off(event, refreshIfVisible));
      socket?.disconnect();
    };
  }, [enabled, refreshNow, socketEvents]);

  return { refreshNow };
}
