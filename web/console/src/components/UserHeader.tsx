"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/auth/store";
import { apiFetch } from "@/lib/api/client";
import { Search, Bell, Shield, Download } from "lucide-react";

interface UserProfile {
  user_id: string;
  msisdn: string;
  role: string;
  kyc_tier: number;
  status: string;
}

export function UserHeader() {
  const { isReady, isAuthenticated, user, logout } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!isReady) return;
    if (!isAuthenticated) {
      router.replace("/login");
    }
  }, [isReady, isAuthenticated, router]);

  useEffect(() => {
    if (!isReady || !isAuthenticated) return;
    apiFetch<{ data: UserProfile }>("/identity/me")
      .then((res) => setProfile(res.data))
      .catch(() => {});
  }, [isReady, isAuthenticated]);

  const getPageTitle = (path: string) => {
    if (path.includes("dashboard")) return "Overview";
    if (path.includes("users")) return "User Management";
    if (path.includes("risk")) return "Risk & Fraud Monitoring";
    if (path.includes("agents")) return "Agent Network";
    if (path.includes("branches")) return "Branch Network";
    if (path.includes("finance")) return "Financial Ledger";
    if (path.includes("ai")) return "AI Center";
    if (path.includes("emergency")) return "Emergency Controls";
    if (path.includes("audit")) return "System Audit Log";
    if (path.includes("reports")) return "Regulatory Reports";
    if (path.includes("config")) return "System Configuration";
    if (path.includes("live")) return "Live Monitoring";
    return "Overview";
  };

  const title = getPageTitle(pathname || "");

  return (
    <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-md px-8 py-4 flex items-center justify-between border-b border-slate-200">
      {/* Left section: Title & Environment */}
      <div className="flex items-center gap-6 flex-1">
        <h1 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h1>
        
        {user?.role === "SUPER_ADMIN" && (
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200/50">
            <Shield className="w-3.5 h-3.5 text-blue-600" />
            <span className="text-[10px] font-bold text-blue-700 uppercase tracking-widest">Production</span>
          </div>
        )}
      </div>

      {/* Center: Search */}
      <div className="hidden lg:flex flex-1 max-w-lg justify-center">
        <div className="relative w-full max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-slate-400" />
          </div>
          <input
            type="text"
            placeholder="Search by User ID, Transaction Hash, or MSISDN..."
            className="block w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg bg-slate-50/50 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
          />
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
            <span className="text-xs font-semibold text-slate-400 border border-slate-200 rounded px-1.5 py-0.5 bg-white">⌘K</span>
          </div>
        </div>
      </div>

      {/* Right section: Actions */}
      <div className="flex items-center gap-4 shrink-0 flex-1 justify-end">
        <button className="relative p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-700 rounded-lg transition-colors border border-transparent hover:border-slate-200">
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 block h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
        </button>

        <div className="h-6 w-px bg-slate-200 mx-2" />

        <button className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors shadow-sm">
          <Download className="w-4 h-4" />
          Export Report
        </button>
      </div>
    </header>
  );
}
