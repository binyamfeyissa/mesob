"use client";

import { EmergencyControls } from "@/features/system/EmergencyControls";
import { AlertOctagon } from "lucide-react";

export default function EmergencyPage() {
  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <AlertOctagon className="w-7 h-7 text-red-600" />
          System Emergency Controls
        </h1>
        <p className="text-sm text-slate-500 mt-2 max-w-2xl">
          Restricted access. These controls have immediate system-wide effects. Use only in critical situations.
        </p>
      </div>
      
      <div className="space-y-6">
        <EmergencyControls />
      </div>
    </div>
  );
}
