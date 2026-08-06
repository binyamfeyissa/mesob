"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Settings, ShieldAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";

interface FeatureFlag {
  name: string;
  enabled: boolean;
  rollout_pct: number;
}

interface ConfigItem {
  key: string;
  value: unknown;
  version: number;
}

export default function ConfigPage() {
  const qc = useQueryClient();
  const [configKey, setConfigKey] = useState("");
  const [configValue, setConfigValue] = useState("");
  const [secondAuth, setSecondAuth] = useState("");
  const [reason, setReason] = useState("");
  const [configError, setConfigError] = useState("");

  const { data: flags, isLoading: flagsLoading } = useQuery({
    queryKey: ["flags"],
    queryFn: () => apiFetch<{ data: FeatureFlag[] }>("/admin/flags"),
  });

  const flagMutation = useMutation({
    mutationFn: ({ flag, enabled, rollout_pct }: { flag: string; enabled: boolean; rollout_pct: number }) =>
      apiFetch(`/admin/flags/${flag}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled, rollout_pct }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["flags"] }),
  });

  const configMutation = useMutation({
    mutationFn: () => {
      if (!configKey || !secondAuth || !reason) {
        throw new Error("Key, second authoriser, and reason are all required");
      }
      let parsed: unknown;
      try { parsed = JSON.parse(configValue); } catch { parsed = configValue; }
      return apiFetch(`/admin/config/${configKey}`, {
        method: "PUT",
        body: JSON.stringify({ value: parsed, second_authoriser_id: secondAuth, reason }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["config"] });
      setConfigKey(""); setConfigValue(""); setSecondAuth(""); setReason(""); setConfigError("");
    },
    onError: (e: Error) => setConfigError(e.message),
  });

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-12">
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Settings className="w-6 h-6 text-blue-600" />
            Feature Flags
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage global system feature toggles and rollout percentages.</p>
        </div>

        {flagsLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : (
          <div className="space-y-4">
            {(flags?.data ?? []).map((f) => (
              <div key={f.name} className="flex flex-col sm:flex-row sm:items-center justify-between bg-white border border-slate-200 shadow-sm rounded-xl p-5 gap-4">
                <div>
                  <span className="font-mono text-base font-semibold text-slate-900">{f.name}</span>
                  <div className="mt-1.5 flex items-center gap-2 text-sm text-slate-500">
                    <span className="bg-slate-100 px-2 py-0.5 rounded text-xs font-semibold">Rollout: {f.rollout_pct}%</span>
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <Badge label={f.enabled ? "ACTIVE" : "INACTIVE"} color={f.enabled ? "green" : "gray"} />
                  <Button
                    size="sm"
                    variant={f.enabled ? "danger" : "primary"}
                    onClick={() => flagMutation.mutate({ flag: f.name, enabled: !f.enabled, rollout_pct: f.rollout_pct })}
                    disabled={flagMutation.isPending}
                    className={!f.enabled ? "bg-blue-600 hover:bg-blue-700 text-white" : ""}
                  >
                    {f.enabled ? "Disable" : "Enable"}
                  </Button>
                </div>
              </div>
            ))}
            {(flags?.data ?? []).length === 0 && (
              <Card>
                <CardContent className="p-12">
                  <EmptyState title="No feature flags" description="There are no feature flags currently configured in the system." />
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>

      <div className="pt-8 border-t border-slate-200">
        <div className="mb-6">
          <h2 className="text-xl font-bold text-slate-900">Update Config (4-eyes)</h2>
          <p className="text-sm text-slate-500 mt-1">Modify global system configurations.</p>
        </div>
        
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800 mb-6 flex items-start gap-3 shadow-sm max-w-2xl">
          <ShieldAlert className="w-5 h-5 shrink-0 text-amber-600" />
          <p className="leading-relaxed font-medium">Config writes require a second authoriser with a different officer ID. All changes are versioned and logged.</p>
        </div>
        
        <Card className="max-w-2xl border-slate-200 shadow-sm">
          <CardContent className="p-6 grid grid-cols-1 gap-5">
            <Input label="Config Key" value={configKey} onChange={(e) => setConfigKey(e.target.value)} placeholder="e.g. kyc.tier1.daily_limit" />
            <Input label="Value (JSON or string)" value={configValue} onChange={(e) => setConfigValue(e.target.value)} placeholder='{"limit": 500000}' />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
              <Input label="Second Authoriser ID" value={secondAuth} onChange={(e) => setSecondAuth(e.target.value)} placeholder="Officer UUID" />
              <Input label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for change" />
            </div>

            {configError && <p className="text-red-500 text-sm font-medium p-3 bg-red-50 rounded-lg border border-red-100">{configError}</p>}
            
            <div className="pt-2">
              <Button onClick={() => configMutation.mutate()} disabled={configMutation.isPending} className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white shadow-sm">
                {configMutation.isPending ? "Updating..." : "Update Config"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
