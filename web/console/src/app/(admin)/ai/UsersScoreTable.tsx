"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchUsers, User } from "@/lib/api/users";
import { recomputeUserScore } from "@/lib/api/ai";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ChevronDown, ChevronUp, User as UserIcon, Search, ChevronLeft, ChevronRight } from "lucide-react";

function UserScoreRow({ user }: { user: User }) {
  const [expanded, setExpanded] = useState(false);

  const { data: scoreRes, isFetching, error } = useQuery({
    queryKey: ["userScore", user.id],
    queryFn: () => recomputeUserScore(user.id),
    staleTime: 5 * 60 * 1000,
    enabled: expanded,
  });

  const score = scoreRes?.score ?? user.credit_score;
  const factors = scoreRes?.factors || [];

  return (
    <>
      <tr className="hover:bg-slate-50 transition-colors border-b border-slate-100">
        <td className="px-6 py-4 text-slate-900 flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600">
            <UserIcon className="w-4 h-4" />
          </div>
          <div>
            <div className="font-medium">{user.full_name}</div>
            <div className="text-xs text-slate-500">{user.msisdn}</div>
          </div>
        </td>
        <td className="px-6 py-4">
          <Badge variant={user.kyc_tier > 0 ? "success" : "warning"}>
            Tier {user.kyc_tier}
          </Badge>
        </td>
        <td className="px-6 py-4 font-semibold">
          {isFetching ? (
            <span className="text-slate-400 text-sm">Calculating...</span>
          ) : error ? (
            <span className="text-red-500 text-sm">
              {error.message === "INSUFFICIENT_HISTORY" ? "Not enough history" : "Error"}
            </span>
          ) : score != null ? (
            <span className={score > 600 ? "text-green-600" : score > 400 ? "text-yellow-600" : "text-red-600"}>
              {score.toFixed(1)}
            </span>
          ) : (
            <span className="text-slate-400 text-sm italic">Not computed</span>
          )}
        </td>
        <td className="px-6 py-4 text-right">
          {(score != null || error?.message === "INSUFFICIENT_HISTORY" || user.credit_score == null) && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 ml-auto"
            >
              {expanded ? "Hide Reasoning" : "View Reasoning"}
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          )}
        </td>
      </tr>
      
      {expanded && factors.length > 0 && (
        <tr className="bg-slate-50/50">
          <td colSpan={4} className="px-6 py-4">
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
              <h4 className="text-sm font-semibold mb-3 text-slate-700">Score Reasoning (Factors)</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {factors.map((f, i) => (
                  <div key={i} className="flex justify-between items-center text-sm p-2 rounded bg-slate-50 border border-slate-100">
                    <span className="text-slate-600 font-medium">{f.feature}</span>
                    <span className="text-slate-900">{f.contribution.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export function UsersScoreTable() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const limit = 10;

  const { data: usersRes, isLoading } = useQuery({
    queryKey: ["usersForScoring", page, search],
    queryFn: () => fetchUsers({ limit, offset: (page - 1) * limit, search }),
    keepPreviousData: true,
  });

  const users = usersRes?.data?.users || [];
  const total = usersRes?.data?.total || 0;
  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-slate-800">User Credit Scores</h3>
        <div className="relative w-64">
          <input
            type="text"
            placeholder="Search users..."
            className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl shadow-sm border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/50">
              <th className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">User</th>
              <th className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">KYC Tier</th>
              <th className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Credit Score</th>
              <th className="px-6 py-3.5 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading && users.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-slate-500">Loading users...</td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-slate-500">No users found.</td>
              </tr>
            ) : (
              users.map((user) => <UserScoreRow key={user.id} user={user} />)
            )}
          </tbody>
        </table>
        
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between bg-slate-50/50">
            <div className="text-sm text-slate-500">
              Showing <span className="font-medium">{(page - 1) * limit + 1}</span> to <span className="font-medium">{Math.min(page * limit, total)}</span> of <span className="font-medium">{total}</span>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
