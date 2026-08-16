import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./client";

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
