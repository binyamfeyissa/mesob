"use client";

import { useState, useCallback } from "react";
import { useWebSocket } from "@/hooks/useWebSocket";
import { Badge } from "@/components/ui/Badge";
import { Activity, Wifi } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";

interface LiveEvent {
  id: string;
  type: string;
  payload: unknown;
  receivedAt: string;
}

const MAX_EVENTS = 100;

const eventColor = (type: string): "blue" | "red" | "yellow" | "green" | "gray" => {
  if (type === "transaction.posted") return "green";
  if (type === "fraud.alert") return "red";
  if (type === "float.low") return "yellow";
  if (type === "metrics.tick") return "blue";
  return "gray";
};

export default function LivePage() {
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [connected, setConnected] = useState(false);

  const handleMessage = useCallback((msg: { type: string; payload: unknown }) => {
    if (msg.type === "pong") return;
    setEvents((prev) => [
      {
        id: crypto.randomUUID(),
        type: msg.type,
        payload: msg.payload,
        receivedAt: new Date().toISOString(),
      },
      ...prev.slice(0, MAX_EVENTS - 1),
    ]);
    if (!connected) setConnected(true);
  }, [connected]);

  useWebSocket(["transactions", "fraud_alerts", "float", "metrics"], handleMessage);

  return (
    <div className="p-8 max-w-7xl mx-auto h-[calc(100vh-80px)] flex flex-col">
      <div className="flex items-center justify-between mb-8 shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-6 h-6 text-blue-600" />
            Live Feed
          </h1>
          <p className="text-sm text-slate-500 mt-1">Real-time stream of core system events</p>
        </div>
        <div className="flex items-center gap-2 bg-white px-4 py-2.5 rounded-lg border border-slate-200 shadow-sm">
          <Wifi className={`w-4 h-4 ${connected ? "text-green-500 animate-pulse" : "text-slate-400"}`} />
          <span className="text-sm font-semibold text-slate-700">{connected ? "Connected" : "Connecting..."}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-6 shrink-0 bg-white p-3 rounded-lg border border-slate-200 shadow-sm inline-flex w-fit">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mr-2 self-center">Filter:</span>
        <Badge label="txn.posted" color="green" />
        <Badge label="fraud.alert" color="red" />
        <Badge label="float.low" color="yellow" />
        <Badge label="metrics.tick" color="blue" />
      </div>

      <Card className="flex-1 overflow-hidden flex flex-col bg-slate-50">
        <CardContent className="p-4 overflow-y-auto flex-1 space-y-3">
          {events.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-4">
              <Activity className="w-12 h-12 opacity-50 animate-pulse" />
              <p className="font-medium text-sm">Listening for real-time events...</p>
            </div>
          )}
          {events.map((e) => (
            <div key={e.id} className="bg-white border border-slate-200 shadow-sm rounded-xl p-4 flex items-start sm:items-center gap-4 hover:shadow-md transition-shadow animate-in fade-in slide-in-from-top-2">
              <div className="shrink-0 w-32">
                <Badge label={e.type} color={eventColor(e.type)} />
              </div>
              <div className="flex-1 min-w-0 bg-slate-50 rounded-lg p-3 border border-slate-100 overflow-x-auto">
                <pre className="text-xs text-slate-700 font-mono">
                  {JSON.stringify(e.payload)}
                </pre>
              </div>
              <div className="text-xs font-semibold text-slate-400 whitespace-nowrap shrink-0 text-right">
                {new Date(e.receivedAt).toLocaleTimeString()}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
