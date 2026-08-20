"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/auth/store";
import {
  LayoutDashboard,
  Users,
  ShieldAlert,
  Store,
  Banknote,
  Bot,
  Siren,
  Activity,
  FileText,
  Settings,
  Radio,
  FileCheck2,
  RefreshCcw,
  Scale,
  LogOut,
  ChevronDown,
  Building2,
  Layers,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const ADMIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/users", label: "Users", icon: Users },
  { href: "/groups", label: "Groups", icon: Layers },
  { href: "/risk", label: "Risk & Fraud", icon: ShieldAlert },
];

const SUPER_ADMIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/users", label: "Users", icon: Users },
  { href: "/groups", label: "Groups", icon: Layers },
  { href: "/system-agents", label: "Agents", icon: Store },
  { href: "/branches", label: "Branches", icon: Building2 },
  { href: "/finance", label: "Finance", icon: Banknote },
  { href: "/ai", label: "AI Center", icon: Bot },
  { href: "/emergency", label: "Emergency", icon: Siren },
  { href: "/audit", label: "Audit Log", icon: Activity },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/config", label: "System Config", icon: Settings },
  { href: "/live", label: "Live Monitoring", icon: Radio },
];

const BRANCH_NAV: NavItem[] = [
  { href: "/kyc-review", label: "KYC Review", icon: FileCheck2 },
  { href: "/settlements", label: "Settlements", icon: RefreshCcw },
  { href: "/disputes", label: "Disputes", icon: Scale },
  { href: "/reconciliation", label: "Reconciliation", icon: FileText },
];

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  BRANCH_MANAGER: "Branch Mgr",
};

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();

  const role = user?.role ?? "";
  const isSuperAdmin = role === "SUPER_ADMIN";
  const isAdmin = role === "ADMIN";
  
  let navItems = BRANCH_NAV;
  if (isSuperAdmin) {
    navItems = SUPER_ADMIN_NAV;
  } else if (isAdmin) {
    navItems = [...ADMIN_NAV, ...BRANCH_NAV];
  }

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const userName = user?.userId ? `User ${user.userId.slice(-4)}` : "Guy Hawkins";

  return (
    <aside className="w-[280px] bg-slate-950 flex flex-col shrink-0 text-slate-300">
      {/* Logo */}
      <div className="px-6 py-8 flex items-center gap-3">
        <Image 
          src="/mesob_logo.png" 
          alt="Mesob Wallet Enterprise Console" 
          width={180} 
          height={40} 
          className="object-contain"
          priority
        />
      </div>

      {/* Nav */}
      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto scrollbar-hide">
        <div className="px-3 pb-3 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
          Main Menu
        </div>
        {navItems.map((item) => {
          const isActive = pathname === item.href || (pathname !== "/" && pathname.startsWith(item.href));
          
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? "bg-blue-600/10 text-blue-500"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              }`}
            >
              <item.icon className={`w-4 h-4 transition-colors ${isActive ? "text-blue-500" : "text-slate-500 group-hover:text-slate-300"}`} strokeWidth={isActive ? 2.5 : 2} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* User footer */}
      <div className="p-4 bg-slate-950 border-t border-slate-900">
        <div className="flex items-center justify-between p-3 rounded-xl hover:bg-slate-900 transition-colors cursor-pointer group">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden shrink-0 border border-slate-700">
               {/* Fallback avatar text */}
               <span className="text-slate-300 font-bold text-sm">
                 {userName.charAt(0)}
               </span>
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-white truncate max-w-[120px]">{userName}</span>
              <span className="text-xs text-slate-500 font-medium">{ROLE_LABEL[role] ?? role}</span>
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors" />
        </div>
        
        <button
          onClick={handleLogout}
          className="w-full mt-2 flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
