"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Users, MoreHorizontal, Shield, Edit2, Ban } from "lucide-react";

interface User {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "BRANCH_MANAGER" | "BRANCH_OFFICER";
  status: "ACTIVE" | "SUSPENDED";
  last_login: string;
}

const mockUsers: User[] = [
  { id: "usr_01", name: "Alice Johnson", email: "alice.j@mesob.com", role: "SUPER_ADMIN", status: "ACTIVE", last_login: "2026-08-06T10:15:00Z" },
  { id: "usr_02", name: "Bob Smith", email: "bob.s@mesob.com", role: "ADMIN", status: "ACTIVE", last_login: "2026-08-05T14:22:00Z" },
  { id: "usr_03", name: "Charlie Davis", email: "charlie.d@mesob.com", role: "BRANCH_MANAGER", status: "ACTIVE", last_login: "2026-08-06T09:00:00Z" },
  { id: "usr_04", name: "Diana Prince", email: "diana.p@mesob.com", role: "BRANCH_OFFICER", status: "SUSPENDED", last_login: "2026-07-20T16:45:00Z" },
  { id: "usr_05", name: "Eve Adams", email: "eve.a@mesob.com", role: "BRANCH_OFFICER", status: "ACTIVE", last_login: "2026-08-06T11:30:00Z" },
];

export default function UsersPage() {
  // Mocking the query
  const { data: users, isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      return new Promise<User[]>((resolve) => setTimeout(() => resolve(mockUsers), 800));
    },
  });

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "SUPER_ADMIN": return <Badge label="Super Admin" color="purple" />;
      case "ADMIN": return <Badge label="Admin" color="blue" />;
      case "BRANCH_MANAGER": return <Badge label="Branch Mgr" color="cyan" />;
      default: return <Badge label="Officer" color="gray" />;
    }
  };

  const columns = [
    { 
      key: "name", 
      header: "User", 
      render: (u: User) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-900">{u.name}</span>
          <span className="text-xs text-slate-500">{u.email}</span>
        </div>
      ) 
    },
    { key: "role", header: "Role", render: (u: User) => getRoleBadge(u.role) },
    { key: "status", header: "Status", render: (u: User) => <Badge label={u.status} color={u.status === "ACTIVE" ? "green" : "red"} /> },
    { key: "last_login", header: "Last Login", render: (u: User) => <span className="text-sm text-slate-600">{new Date(u.last_login).toLocaleString()}</span> },
    { 
      key: "actions", 
      header: "", 
      className: "text-right",
      render: (u: User) => (
        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" size="sm" className="px-2" title="Edit Role"><Edit2 className="w-4 h-4" /></Button>
          <Button variant="danger" size="sm" className="px-2" title={u.status === "ACTIVE" ? "Suspend" : "Unsuspend"}>
            <Ban className="w-4 h-4" />
          </Button>
        </div>
      ) 
    }
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-blue-600" />
            Users Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">Manage internal system users, permissions, and roles.</p>
        </div>
        <Button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700">
          <Shield className="w-4 h-4" />
          Add User
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : users && users.length > 0 ? (
            <Table 
              columns={columns} 
              data={users} 
              keyField="id" 
            />
          ) : (
            <div className="p-12">
              <EmptyState 
                icon={Users}
                title="No Users Found" 
                description="There are no users registered in the system."
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
