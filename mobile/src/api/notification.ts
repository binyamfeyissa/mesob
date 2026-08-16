import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { apiFetch, getAccessToken, GATEWAY_URL } from "./client";

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  status: "READ" | "UNREAD" | "ACTION_TAKEN";
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export function useNotifications() {
  return useQuery<{ data: Notification[] }>({
    queryKey: ["notifications"],
    queryFn: () => apiFetch("/notify/in-app"),
    refetchInterval: 3000, // Poll every 3s for instant feel
  });
}

export function useUnreadNotificationsCount() {
  return useQuery<{ data: { count: number } }>({
    queryKey: ["notifications", "unread-count"],
    queryFn: () => apiFetch("/notify/in-app/unread-count"),
    refetchInterval: 3000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/notify/in-app/${id}/read`, { method: "PUT" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
    },
  });
}

export function useNotificationWebSocket() {
  const queryClient = useQueryClient();
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;

    // Convert http:// to ws://
    const wsUrl = GATEWAY_URL.replace("http", "ws") + `/v1/notify/ws?token=${token}`;
    
    let reconnectTimer: NodeJS.Timeout;
    
    const connect = () => {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          // Invalidate data globally so Wallet, notifications, etc reflect updates instantly
          queryClient.invalidateQueries({ queryKey: ["notifications"] });
          queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
          queryClient.invalidateQueries({ queryKey: ["balance"] });
          queryClient.invalidateQueries({ queryKey: ["entries"] });
          // If it's a specific OTP payload
          // You could optionally push to a local Zustand store to show a banner/toast here
        } catch (err) {}
      };

      ws.onclose = () => {
        // Attempt to reconnect on drop
        reconnectTimer = setTimeout(connect, 3000);
      };
    };

    connect();

    return () => {
      clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [queryClient]);
}
