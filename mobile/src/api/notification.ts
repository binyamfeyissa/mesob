import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { apiFetch, getAccessToken } from "./client";
import { useGatewayUrl } from "../lib/gateway";
import { useAuthStore } from "../lib/authStore";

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
  });
}

export function useUnreadNotificationsCount() {
  const { isAuthenticated } = useAuthStore();
  return useQuery<{ data: { count: number } }>({
    queryKey: ["notifications", "unread-count"],
    queryFn: () => apiFetch("/notify/in-app/unread-count"),
    enabled: isAuthenticated,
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
  const { isAuthenticated } = useAuthStore();
  const gatewayUrl = useGatewayUrl();

  useEffect(() => {
    const token = getAccessToken();
    if (!token || !isAuthenticated) return;

    // Convert http:// to ws://
    const wsUrl = gatewayUrl.replace("http", "ws") + `/v1/notify/ws?token=${token}`;
    
    let reconnectTimer: NodeJS.Timeout;
    
    const connect = () => {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          
          // Ignore ping/pong heartbeats to prevent infinite refetching
          if (payload && (payload.type === "ping" || payload.type === "pong" || payload.event === "ping")) {
            return;
          }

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
  }, [queryClient, isAuthenticated, gatewayUrl]);
}
