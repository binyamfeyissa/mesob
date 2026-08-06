"use client";

import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { FileText, Download, PieChart, Users, Store, ShieldAlert } from "lucide-react";

export default function ReportsPage() {
  const reports = [
    {
      id: "rpt_01",
      title: "End of Day (EOD) Reconciliation",
      description: "Daily summary of all branch and agent balances compared to system ledger.",
      icon: PieChart,
      color: "text-blue-600",
      bg: "bg-blue-50"
    },
    {
      id: "rpt_02",
      title: "Active Users & KYC Status",
      description: "Monthly export of all onboarded users and their current KYC tier/status.",
      icon: Users,
      color: "text-green-600",
      bg: "bg-green-50"
    },
    {
      id: "rpt_03",
      title: "Agent Commissions",
      description: "Weekly calculation of all agent commissions generated from deposits/withdrawals.",
      icon: Store,
      color: "text-purple-600",
      bg: "bg-purple-50"
    },
    {
      id: "rpt_04",
      title: "Risk & Fraud Interventions",
      description: "Quarterly summary of AI-blocked transactions and manual fraud overrides.",
      icon: ShieldAlert,
      color: "text-red-600",
      bg: "bg-red-50"
    }
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-6 h-6 text-blue-600" />
            Reports & Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-1">Generate and download system-wide operational reports.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
        {reports.map((report) => (
          <Card key={report.id} className="hover:border-blue-200 transition-colors">
            <CardContent className="p-6 flex gap-4">
              <div className={`w-12 h-12 rounded-xl ${report.bg} flex items-center justify-center shrink-0`}>
                <report.icon className={`w-6 h-6 ${report.color}`} />
              </div>
              <div className="flex-1 space-y-3">
                <div>
                  <h3 className="font-bold text-slate-900">{report.title}</h3>
                  <p className="text-sm text-slate-500 leading-relaxed mt-1">{report.description}</p>
                </div>
                
                <div className="flex items-center gap-3 pt-2">
                  <Button variant="secondary" size="sm" className="flex items-center gap-2">
                    <Download className="w-4 h-4" />
                    CSV
                  </Button>
                  <Button variant="secondary" size="sm" className="flex items-center gap-2">
                    <Download className="w-4 h-4" />
                    PDF
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
