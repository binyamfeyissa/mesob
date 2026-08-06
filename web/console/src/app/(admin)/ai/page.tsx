"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Bot, Settings2, BrainCircuit, MessageSquareText, ShieldAlert } from "lucide-react";

export default function AICenterPage() {
  const [autoBlockEnabled, setAutoBlockEnabled] = useState(true);
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(true);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Bot className="w-6 h-6 text-blue-600" />
            AI Center
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage AI models for fraud detection and automated support.</p>
        </div>
        <Button variant="secondary" className="flex items-center gap-2">
          <Settings2 className="w-4 h-4" />
          Model Config
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-blue-100 shadow-sm">
          <CardContent className="p-6">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide">Risk Model Accuracy</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-1 font-mono">99.2%</h3>
            <p className="text-xs text-green-600 mt-1 font-medium">Last trained: 2h ago</p>
          </CardContent>
        </Card>

        <Card className="border-blue-100 shadow-sm">
          <CardContent className="p-6">
            <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center mb-4">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide">Auto-Blocked (24h)</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-1 font-mono">142 Txns</h3>
            <p className="text-xs text-slate-500 mt-1 font-medium">Estimated prevention: 420K ETB</p>
          </CardContent>
        </Card>

        <Card className="border-blue-100 shadow-sm">
          <CardContent className="p-6">
            <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center mb-4">
              <MessageSquareText className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-500 uppercase tracking-wide">Support Automation</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-1 font-mono">78%</h3>
            <p className="text-xs text-slate-500 mt-1 font-medium">Queries resolved without human</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card>
          <CardContent className="p-6 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Fraud Detection Engine (Gemini)</h2>
              <p className="text-sm text-slate-500 mt-1">Real-time analysis of transaction patterns to detect anomalies.</p>
            </div>
            
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div>
                <p className="font-semibold text-slate-900">Automated Blocking</p>
                <p className="text-sm text-slate-500">Automatically block transactions exceeding 95% risk score.</p>
              </div>
              <button 
                onClick={() => setAutoBlockEnabled(!autoBlockEnabled)}
                className={`w-12 h-6 rounded-full transition-colors relative ${autoBlockEnabled ? "bg-blue-600" : "bg-slate-300"}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${autoBlockEnabled ? "translate-x-7" : "translate-x-1"}`} />
              </button>
            </div>

            <div className="flex gap-2">
              <Button className="w-full">View Fraud Logs</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Customer Support Bot (LLM)</h2>
              <p className="text-sm text-slate-500 mt-1">First-line response for in-app support chats and common queries.</p>
            </div>
            
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div>
                <p className="font-semibold text-slate-900">Auto-Reply Assistant</p>
                <p className="text-sm text-slate-500">Enable the bot to reply to users automatically.</p>
              </div>
              <button 
                onClick={() => setAutoReplyEnabled(!autoReplyEnabled)}
                className={`w-12 h-6 rounded-full transition-colors relative ${autoReplyEnabled ? "bg-blue-600" : "bg-slate-300"}`}
              >
                <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${autoReplyEnabled ? "translate-x-7" : "translate-x-1"}`} />
              </button>
            </div>

            <div className="flex gap-2">
              <Button className="w-full">Edit Knowledge Base</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
