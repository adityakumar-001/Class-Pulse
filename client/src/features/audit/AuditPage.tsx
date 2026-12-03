import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Filter,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import type { AuditLogItem } from "@classpulse/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { adminApi } from "@/features/admin/api";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, timeAgo, titleCase } from "@/lib/format";
import { cn } from "@/lib/cn";

const actionTones: Record<string, string> = {
  approved: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
  activated: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
  created: "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300",
  updated: "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300",
  rejected: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
  suspended: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
  deactivated: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
  password: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
};

function actionTone(action: string): string {
  const suffix = action.split(".").pop() ?? "";
  return actionTones[suffix] ?? "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300";
}

function AuditRow({ log }: { log: AuditLogItem }) {
  const [expanded, setExpanded] = useState(false);
  const hasMetadata = log.metadata && Object.keys(log.metadata).length > 0;

  return (
    <li className="relative pl-8">
      <span className="absolute left-0 top-4 flex h-6 w-6 items-center justify-center rounded-full bg-white ring-2 ring-slate-200 dark:bg-ink-900 dark:ring-white/15">
        <span className="h-2 w-2 rounded-full bg-brand-500" />
      </span>
      <div className="rounded-2xl border border-slate-100 bg-white p-4 transition-colors hover:border-brand-200 dark:border-white/10 dark:bg-white/[0.02] dark:hover:border-brand-500/30">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
              actionTone(log.action),
            )}
          >
            {log.action.replace(/[._]/g, " ")}
          </span>
          <Badge variant="neutral">{log.entityType}</Badge>
          <span
            className="ml-auto text-[11px] text-slate-400"
            title={formatDateTime(log.createdAt)}
          >
            {timeAgo(log.createdAt)}
          </span>
        </div>
        <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-100">{log.summary}</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {log.actorName} · {formatDateTime(log.createdAt)} · IP {log.ip}
        </p>
        {hasMetadata ? (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              className="text-[11px] font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
            >
              {expanded ? "Hide details" : "Show details"}
            </button>
            {expanded ? (
              <pre className="mt-2 overflow-x-auto rounded-xl bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-200">
                {JSON.stringify(log.metadata, null, 2)}
              </pre>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

export function AuditPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [action, entityType, debouncedSearch, from, to]);

  const query = useQuery({
    queryKey: ["admin", "audit", { page, action, entityType, debouncedSearch, from, to }],
    queryFn: () =>
      adminApi.auditLogs({
        page,
        limit: 20,
        action: action || undefined,
        entityType: entityType || undefined,
        search: debouncedSearch || undefined,
        from: from || undefined,
        to: to || undefined,
      }),
  });

  const data = query.data;
  const items = data?.items ?? [];

  const actions = useMemo(() => {
    const set = new Set<string>();
    for (const item of data?.items ?? []) set.add(item.action);
    return [...set].sort();
  }, [data?.items]);

  const entityTypes = useMemo(() => {
    const set = new Set<string>();
    for (const item of data?.items ?? []) set.add(item.entityType);
    return [...set].sort();
  }, [data?.items]);

  const hasFilters = Boolean(action || entityType || debouncedSearch || from || to);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System · Phase 7"
        title="Audit log"
        description="Every approval, suspension, profile edit, settings change, and master-data change, with who did it and when. Search and filter across the full history."
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void query.refetch()}
            loading={query.isFetching}
          >
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="flex items-center gap-4 p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
            <ClipboardList className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {data?.total ?? "—"}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Recorded events</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-500/10 dark:text-teal-300">
            <Activity className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {actions.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Action types on this page</p>
          </div>
        </Card>
        <Card className="flex items-center gap-4 p-5">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {entityTypes.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Entity types on this page</p>
          </div>
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search the full history…"
              leftIcon={<Search className="h-4 w-4" />}
              className="h-9 w-full text-xs sm:w-60"
              aria-label="Search audit entries"
            />
            <Select
              value={action}
              onChange={(event) => setAction(event.target.value)}
              className="h-9 w-full text-xs sm:w-52"
              aria-label="Filter by action"
            >
              <option value="">All actions</option>
              {actions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
            <Select
              value={entityType}
              onChange={(event) => setEntityType(event.target.value)}
              className="h-9 w-full text-xs sm:w-44"
              aria-label="Filter by entity type"
            >
              <option value="">All entities</option>
              {entityTypes.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => setFrom(event.target.value)}
              className="h-9 w-full text-xs sm:w-36"
              aria-label="Filter from date"
            />
            <Input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
              className="h-9 w-full text-xs sm:w-36"
              aria-label="Filter to date"
            />
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="neutral">
              <Filter className="h-3 w-3" />
              {items.length} shown
            </Badge>
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setAction("");
                  setEntityType("");
                  setSearch("");
                  setFrom("");
                  setTo("");
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </Card>

      {query.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <EmptyState
          icon={RefreshCw}
          title="Could not load the audit log"
          description={errorMessage(query.error)}
          action={<Button onClick={() => void query.refetch()}>Try again</Button>}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={hasFilters ? "No entries match these filters" : "No activity recorded yet"}
          description={
            hasFilters
              ? "Try a different search, date range, action, or entity type."
              : "Approving a teacher, editing a profile, or changing a section will create the first entry."
          }
        />
      ) : (
        <>
          <ol className="relative space-y-3 before:absolute before:bottom-4 before:left-3 before:top-4 before:w-px before:bg-slate-200 dark:before:bg-white/10">
            {items.map((log) => (
              <AuditRow key={log.id} log={log} />
            ))}
          </ol>

          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Page {data?.page ?? 1} of {data?.totalPages ?? 1} · {data?.total ?? 0} events
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={(data?.page ?? 1) <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                leftIcon={<ChevronLeft className="h-4 w-4" />}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={(data?.page ?? 1) >= (data?.totalPages ?? 1)}
                onClick={() => setPage((value) => value + 1)}
                rightIcon={<ChevronRight className="h-4 w-4" />}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <p className="text-center text-[11px] text-slate-400">
        Entries are append-only. {titleCase("admin actions")} cannot be deleted from this view.
      </p>
    </div>
  );
}
