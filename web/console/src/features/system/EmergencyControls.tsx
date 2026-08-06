"use client";

import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { AlertTriangle, Power } from "lucide-react";

export function EmergencyControls() {
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const toggleMutation = useMutation({
    mutationFn: (enabled: boolean) =>
      apiFetch("/admin/emergency/maintenance", {
        method: "POST",
        body: JSON.stringify({ enabled }),
      }),
    onSuccess: (_, enabled) => {
      setMaintenanceMode(enabled);
      setShowConfirm(false);
    },
    onError: (err) => {
      alert("Failed to toggle maintenance mode: " + err.message);
      setShowConfirm(false);
    },
  });

  const handleConfirm = () => {
    toggleMutation.mutate(!maintenanceMode);
  };

  return (
    <Card className="border-red-200 shadow-sm overflow-hidden">
      <CardContent className="p-0">
        <div className="bg-red-50/50 p-6 border-b border-red-100 flex items-start gap-4">
          <div className="bg-red-100 p-2.5 rounded-lg shrink-0">
            <AlertTriangle className="w-6 h-6 text-red-600" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-red-900">Emergency Maintenance Mode</h2>
            <p className="text-sm text-red-700/80 mt-1 max-w-3xl">
              Enabling this will immediately stop all new transactions and force all active users into a maintenance screen.
              This action is logged and should only be used during critical outages or active security incidents.
            </p>
          </div>
        </div>
        
        <div className="p-6 bg-white flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-700">Current Status</p>
            <div className="flex items-center gap-2 mt-1">
              <span className={`w-2 h-2 rounded-full ${maintenanceMode ? "bg-red-500 animate-pulse" : "bg-green-500"}`} />
              <span className="text-sm font-mono text-slate-600">
                {maintenanceMode ? "SYSTEM IN MAINTENANCE" : "SYSTEM OPERATIONAL"}
              </span>
            </div>
          </div>

          {!showConfirm ? (
            <Button
              variant={maintenanceMode ? "secondary" : "danger"}
              onClick={() => setShowConfirm(true)}
              className="flex items-center gap-2"
            >
              <Power className="w-4 h-4" />
              {maintenanceMode ? "Disable Maintenance Mode" : "Enable Maintenance Mode"}
            </Button>
          ) : (
            <div className="flex items-center gap-3 bg-slate-50 p-2 rounded-lg border border-slate-200">
              <span className="text-sm font-semibold text-slate-700 px-2">Are you absolutely sure?</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowConfirm(false)}
                disabled={toggleMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleConfirm}
                disabled={toggleMutation.isPending}
              >
                {toggleMutation.isPending ? "Executing..." : "Yes, Execute"}
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
