import { CalendarDays, Mail, Phone, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { AccountSecurityCard } from "@/features/profile/AccountSecurityCard";
import { AvatarUploader } from "@/features/profile/AvatarUploader";
import { PasswordCard } from "@/features/profile/PasswordCard";
import { formatDate } from "@/lib/format";
import { useAuthStore } from "@/stores/authStore";

export function AdminProfilePage() {
  const user = useAuthStore((state) => state.user);

  if (!user) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-48 rounded-3xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personal · Account"
        title="My profile"
        description="Manage the account you use to run ClassPulse: profile photo, sign-in email, linked mobile number, and password."
        actions={<StatusBadge status={user.status} />}
      />

      <Card className="relative overflow-hidden border-0 bg-gradient-to-br from-slate-900 via-brand-900 to-indigo-950 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-mint-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-brand-400/20 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <AvatarUploader user={user} />
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <Badge variant="brand" className="bg-white/10 text-brand-100 ring-white/20">
                <ShieldCheck className="h-3 w-3" />
                Administrator
              </Badge>
              <StatusBadge status={user.status} />
            </div>
            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {user.fullName}
            </h2>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-brand-100 sm:justify-start">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {user.email}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5" />
                {user.phone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                Joined {formatDate(user.createdAt)}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-1 sm:gap-2">
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur sm:text-left">
              <p className="text-[10px] uppercase tracking-wider text-brand-200">Role</p>
              <p className="font-display text-sm font-bold capitalize">{user.role}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center backdrop-blur sm:text-left">
              <p className="text-[10px] uppercase tracking-wider text-brand-200">Account</p>
              <p className="font-display text-sm font-bold">Active</p>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <AccountSecurityCard user={user} className="lg:col-span-2" />
        <PasswordCard />
      </div>
    </div>
  );
}
