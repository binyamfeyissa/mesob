"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { 
  User as UserIcon, Wallet, Activity, ShieldAlert, ArrowLeft, 
  Ban, CheckCircle, CreditCard, RefreshCcw, Landmark, Clock, CalendarDays, Key, Globe
} from "lucide-react";
import { fetchUserDetail, updateUserStatus, UserTransaction, UserIqub, UserIddir } from "@/lib/api/users";
import { Table } from "@/components/ui/Table";

const formatMoney = (minor: number) => {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(minor / 100);
};

export default function UserDetailPage() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const queryClient = useQueryClient();

  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [activeTab, setActiveTab] = useState('overview');

  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-user", id],
    queryFn: () => fetchUserDetail(id),
  });

  const handleUpdateStatus = async (newStatus: string) => {
    const reason = prompt(`Please enter a reason for changing status to ${newStatus}:`);
    if (!reason) return;
    
    setIsUpdatingStatus(true);
    try {
      await updateUserStatus(id, newStatus, reason);
      queryClient.invalidateQueries({ queryKey: ["admin-user", id] });
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      alert(`User status updated to ${newStatus}`);
    } catch (e: any) {
      alert(`Failed to update status: ${e.message}`);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-4 md:p-8 max-w-7xl mx-auto">
        <div className="bg-red-50 text-red-600 p-6 rounded-2xl flex flex-col items-center justify-center gap-4 border border-red-200 text-center">
          <div className="bg-red-100 p-3 rounded-full">
            <ShieldAlert className="w-8 h-8 text-red-500" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Error Loading User</h2>
            <p className="text-sm mt-1">The user might not exist or there is a server error.</p>
          </div>
          <Button variant="secondary" className="mt-2" onClick={() => router.back()}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Go Back
          </Button>
        </div>
      </div>
    );
  }

  const { profile, ledger, transactions, iqub, iddir } = data.data;

  const txnColumns = [
    { key: "id", header: "Txn ID", render: (t: UserTransaction) => <span className="text-xs font-mono text-slate-500 bg-slate-50 px-2 py-1 rounded-md border border-slate-100">{t.id.substring(0, 8)}</span> },
    { key: "created_at", header: "Date", render: (t: UserTransaction) => <span className="text-sm text-slate-600 whitespace-nowrap">{new Date(t.created_at).toLocaleString()}</span> },
    { key: "type", header: "Type", render: (t: UserTransaction) => <span className="text-sm font-medium text-slate-700">{t.type}</span> },
    { 
      key: "amount", 
      header: "Amount", 
      render: (t: UserTransaction) => (
        <span className={`text-sm font-bold whitespace-nowrap ${t.direction === 'C' ? 'text-emerald-600' : 'text-slate-900'}`}>
          {t.direction === 'C' ? '+' : '-'}{formatMoney(t.amount_minor)} ETB
        </span>
      ) 
    },
    { key: "status", header: "Status", render: (t: UserTransaction) => <Badge label={t.status} color={t.status === 'POSTED' ? 'green' : t.status === 'PENDING' ? 'yellow' : 'gray'} /> },
  ];

  const iqubColumns = [
    { key: "group_name", header: "Group", render: (i: UserIqub) => <span className="text-sm font-semibold text-slate-800">{i.group_name}</span> },
    { key: "cycle_minor", header: "Cycle Amount", render: (i: UserIqub) => <span className="text-sm font-medium whitespace-nowrap">{formatMoney(i.cycle_minor)} ETB</span> },
    { key: "frequency", header: "Freq", render: (i: UserIqub) => <span className="text-sm capitalize text-slate-600">{i.frequency.toLowerCase()}</span> },
    { key: "cycle_state", header: "Status", render: (i: UserIqub) => <Badge label={i.cycle_state} color={i.cycle_state === 'PAID' ? 'green' : 'yellow'} /> },
  ];

  const iddirColumns = [
    { key: "group_name", header: "Group", render: (i: UserIddir) => <span className="text-sm font-semibold text-slate-800">{i.group_name}</span> },
    { key: "premium_minor", header: "Premium", render: (i: UserIddir) => <span className="text-sm font-medium whitespace-nowrap">{formatMoney(i.premium_minor)} ETB</span> },
    { key: "frequency", header: "Freq", render: (i: UserIddir) => <span className="text-sm capitalize text-slate-600">{i.frequency.toLowerCase()}</span> },
    { key: "coverage_status", header: "Coverage", render: (i: UserIddir) => <Badge label={i.coverage_status} color={i.coverage_status === 'ACTIVE' ? 'green' : 'red'} /> },
  ];

  const tabs = [
    { id: 'overview', label: 'Overview', icon: <UserIcon className="w-4 h-4 mr-2" /> },
    { id: 'transactions', label: `Transactions (${transactions.length})`, icon: <Activity className="w-4 h-4 mr-2" /> },
    { id: 'iqub', label: `Iqub Memberships (${iqub.length})`, icon: <RefreshCcw className="w-4 h-4 mr-2" /> },
    { id: 'iddir', label: `Iddir Memberships (${iddir.length})`, icon: <Landmark className="w-4 h-4 mr-2" /> },
  ];

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 pb-20">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm transition-all hover:shadow-md">
        <div className="flex items-center gap-5">
          <Button variant="secondary" size="sm" onClick={() => router.push('/users')} className="h-10 w-10 rounded-xl hover:bg-slate-100 transition-colors">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <div className="bg-blue-50 p-2 rounded-lg">
                <UserIcon className="w-6 h-6 text-blue-600" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {profile.msisdn}
              </h1>
              <Badge label={profile.status} color={profile.status === "ACTIVE" ? "green" : "red"} className="ml-2" />
            </div>
            <div className="flex items-center gap-2 mt-2 text-sm text-slate-500 font-mono bg-slate-50 px-3 py-1 rounded-md w-fit border border-slate-100">
              <Key className="w-3.5 h-3.5" /> {profile.id}
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
          {profile.status === "ACTIVE" ? (
            <Button 
              variant="danger" 
              onClick={() => handleUpdateStatus("SUSPENDED")}
              disabled={isUpdatingStatus}
              className="w-full md:w-auto rounded-xl shadow-sm hover:shadow-md transition-all"
            >
              <Ban className="w-4 h-4 mr-2" /> Suspend User
            </Button>
          ) : (
            <Button 
              className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm hover:shadow-md transition-all" 
              onClick={() => handleUpdateStatus("ACTIVE")}
              disabled={isUpdatingStatus}
            >
              <CheckCircle className="w-4 h-4 mr-2" /> Reactivate User
            </Button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto gap-2 bg-slate-100 p-1.5 rounded-xl border border-slate-200 hide-scrollbar">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center whitespace-nowrap px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
              activeTab === tab.id 
                ? 'bg-white text-slate-900 shadow-sm border-slate-200' 
                : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Wallet Card */}
            <Card className="border-0 shadow-lg overflow-hidden relative bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white transform transition-transform hover:scale-[1.01] duration-300">
              <div className="absolute top-0 right-0 p-32 bg-white opacity-5 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
              <div className="absolute bottom-0 left-0 p-24 bg-blue-500 opacity-10 rounded-full blur-3xl -ml-12 -mb-12 pointer-events-none"></div>
              
              <CardHeader className="pb-2 border-b border-white/10 relative z-10">
                <h3 className="text-lg flex items-center gap-2 text-white/90 font-medium">
                  <Wallet className="w-5 h-5 text-blue-400" />
                  Current Balance
                </h3>
              </CardHeader>
              <CardContent className="pt-6 relative z-10">
                {ledger ? (
                  <div className="space-y-6">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-4xl font-extrabold tracking-tight">
                          {formatMoney(ledger.balance_minor)}
                        </span>
                        <span className="text-xl font-medium text-white/60">{ledger.currency}</span>
                      </div>
                    </div>
                    <div className="bg-black/20 p-3 rounded-xl border border-white/10 flex items-center justify-between">
                      <span className="text-xs text-white/60 uppercase tracking-wider font-semibold">Account ID</span>
                      <span className="text-xs font-mono text-white/90">{ledger.account_id.split('-')[0]}•••{ledger.account_id.split('-').pop()?.slice(-4)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-white/60 text-center py-8 bg-black/10 rounded-xl border border-white/5">
                    No wallet account configured for this user.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Profile Details */}
            <Card className="border-slate-200 shadow-sm hover:shadow-md transition-shadow">
              <CardHeader className="border-b border-slate-100 bg-slate-50/50">
                <h3 className="text-base flex items-center gap-2 text-slate-800">
                  <ShieldAlert className="w-4 h-4 text-blue-500" />
                  Account Attributes
                </h3>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-slate-100">
                  <div className="flex justify-between items-center p-4 hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-3 text-sm text-slate-500">
                      <CheckCircle className="w-4 h-4 text-slate-400" />
                      <span>KYC Verification</span>
                    </div>
                    <Badge label={`Tier ${profile.kyc_tier}`} color={profile.kyc_tier > 0 ? "blue" : "gray"} className="px-3" />
                  </div>
                  <div className="flex justify-between items-center p-4 hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-3 text-sm text-slate-500">
                      <ShieldAlert className="w-4 h-4 text-slate-400" />
                      <span>System Role</span>
                    </div>
                    <span className="text-sm font-semibold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md">{profile.role}</span>
                  </div>
                  <div className="flex justify-between items-center p-4 hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-3 text-sm text-slate-500">
                      <CalendarDays className="w-4 h-4 text-slate-400" />
                      <span>Joined Date</span>
                    </div>
                    <span className="text-sm font-medium text-slate-700">{new Date(profile.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                  </div>
                  <div className="flex justify-between items-center p-4 hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-3 text-sm text-slate-500">
                      <Globe className="w-4 h-4 text-slate-400" />
                      <span>Language</span>
                    </div>
                    <span className="text-sm font-medium text-slate-700 uppercase bg-slate-100 px-2 py-0.5 rounded text-xs">{profile.preferred_lang}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 2: TRANSACTIONS */}
        {activeTab === 'transactions' && (
          <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all">
            <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-100 bg-slate-50/50 gap-4">
              <h3 className="text-base flex items-center gap-2 text-slate-800">
                <div className="bg-blue-100 p-1.5 rounded-lg">
                  <Activity className="w-4 h-4 text-blue-600" />
                </div>
                Transaction History
              </h3>
              <div className="flex items-center gap-2 text-xs text-slate-500 bg-white px-3 py-1.5 rounded-md border border-slate-200 shadow-sm">
                <Clock className="w-3.5 h-3.5" />
                Showing up to 50 latest entries
              </div>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {transactions.length > 0 ? (
                <div className="min-w-[600px]">
                  <Table columns={txnColumns as any} data={transactions as any} keyField="id" />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-16 text-center">
                  <div className="bg-slate-50 p-4 rounded-full mb-4 ring-8 ring-slate-50/50">
                    <CreditCard className="w-8 h-8 text-slate-300" />
                  </div>
                  <p className="text-base font-medium text-slate-800">No transactions found</p>
                  <p className="text-sm text-slate-500 mt-1">This user hasn't performed any financial activities yet.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 3: IQUB MEMBERSHIPS */}
        {activeTab === 'iqub' && (
          <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <h3 className="text-base flex items-center gap-2 text-slate-800">
                <div className="bg-purple-100 p-1.5 rounded-lg">
                  <RefreshCcw className="w-4 h-4 text-purple-600" />
                </div>
                Iqub Memberships <Badge label={iqub.length.toString()} color="gray" className="ml-1 px-1.5" />
              </h3>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {iqub.length > 0 ? (
                <div className="min-w-[400px]">
                  <Table columns={iqubColumns as any} data={iqub as any} keyField="id" />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-16 text-center">
                  <div className="bg-slate-50 p-4 rounded-full mb-4 ring-8 ring-slate-50/50">
                    <RefreshCcw className="w-8 h-8 text-slate-300" />
                  </div>
                  <p className="text-base font-medium text-slate-800">Not a member of any Iqub</p>
                  <p className="text-sm text-slate-500 mt-1">This user hasn't joined any savings groups yet.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 4: IDDIR MEMBERSHIPS */}
        {activeTab === 'iddir' && (
          <Card className="border-slate-200 shadow-sm hover:shadow-md transition-all">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <h3 className="text-base flex items-center gap-2 text-slate-800">
                <div className="bg-cyan-100 p-1.5 rounded-lg">
                  <Landmark className="w-4 h-4 text-cyan-600" />
                </div>
                Iddir Memberships <Badge label={iddir.length.toString()} color="gray" className="ml-1 px-1.5" />
              </h3>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {iddir.length > 0 ? (
                <div className="min-w-[400px]">
                  <Table columns={iddirColumns as any} data={iddir as any} keyField="id" />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center p-16 text-center">
                  <div className="bg-slate-50 p-4 rounded-full mb-4 ring-8 ring-slate-50/50">
                    <Landmark className="w-8 h-8 text-slate-300" />
                  </div>
                  <p className="text-base font-medium text-slate-800">Not a member of any Iddir</p>
                  <p className="text-sm text-slate-500 mt-1">This user hasn't joined any insurance groups yet.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

