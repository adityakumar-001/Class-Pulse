import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import { useAuthStore } from "@/stores/authStore";

const SOCKET_URL =
  (import.meta.env.VITE_SOCKET_URL as string | undefined)?.replace(/\/$/, "") ??
  window.location.origin;

/**
 * Keeps attendance screens in sync when another admin marks a record or a
 * teacher checks in/out. The socket is authenticated with the access token and
 * reconnects whenever the token rotates.
 */
export function RealtimeBridge() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((state) => state.accessToken);
  const status = useAuthStore((state) => state.status);

  useEffect(() => {
    if (status !== "authenticated" || !accessToken) return;

    const socket: Socket = io(SOCKET_URL, {
      auth: { token: accessToken },
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    const refreshAttendance = () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "attendance"] });
      void queryClient.invalidateQueries({ queryKey: ["teacher", "attendance"] });
      void queryClient.invalidateQueries({ queryKey: ["teacher", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
    };

    socket.on("attendance:marked", refreshAttendance);
    socket.on("attendance:updated", refreshAttendance);

    return () => {
      socket.disconnect();
    };
  }, [accessToken, status, queryClient]);

  return null;
}
