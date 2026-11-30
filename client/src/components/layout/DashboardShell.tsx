import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, ChevronDown, LogOut, Menu, Settings, Sparkles, UserRound } from "lucide-react";
import type { Role } from "@classpulse/shared";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/Drawer";
import { Logo } from "@/components/shared/Logo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { authApi } from "@/features/auth/api";
import { cn } from "@/lib/cn";
import { useAuthStore } from "@/stores/authStore";
import { useUiStore } from "@/stores/uiStore";
import type { NavSection } from "./nav";

interface DashboardShellProps {
  role: Role;
  nav: NavSection[];
}

const roleLabel: Record<Role, string> = {
  admin: "Admin console",
  teacher: "Teacher workspace",
};

function usePageTitle(nav: NavSection[]): string {
  const location = useLocation();
  const items = nav.flatMap((section) => section.items);
  const match = items
    .filter((item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0];
  return match?.label ?? "ClassPulse";
}

function SidebarContent({ role, nav }: DashboardShellProps) {
  const user = useAuthStore((state) => state.user);
  const clear = useAuthStore((state) => state.clear);
  const navigate = useNavigate();
  const setSidebarOpen = useUiStore((state) => state.setSidebarOpen);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Local session is cleared even if the network call fails.
    } finally {
      clear();
      setSidebarOpen(false);
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="flex h-full flex-col gap-5 p-4">
      <div className="flex items-center justify-between pr-8 lg:pr-0">
        <Logo to={role === "admin" ? "/admin" : "/teacher"} />
        <Badge variant={role === "admin" ? "brand" : "mint"} className="hidden xl:inline-flex">
          {role === "admin" ? "Admin" : "Teacher"}
        </Badge>
      </div>

      <nav className="no-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto pb-2">
        {nav.map((section) => (
          <div key={section.label}>
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
              {section.label}
            </p>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-all duration-200",
                          isActive
                            ? "bg-brand-50 text-brand-700 shadow-sm shadow-brand-600/5 dark:bg-brand-500/10 dark:text-brand-200"
                            : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white",
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            className={cn(
                              "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
                              isActive
                                ? "bg-brand-600 text-white shadow-md shadow-brand-600/25"
                                : "bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-slate-700 dark:bg-white/5 dark:text-slate-400 dark:group-hover:bg-white/10 dark:group-hover:text-white",
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="truncate">{item.label}</span>
                          {item.soon ? (
                            <span className="ml-auto rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-400 dark:bg-white/5 dark:text-slate-500">
                              {item.soon}
                            </span>
                          ) : null}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="relative shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-900 p-3.5 text-white shadow-lg shadow-brand-900/20">
        <Sparkles className="absolute -right-3 -top-3 h-16 w-16 text-white/10" />
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-200">
          Phase 2 live
        </p>
        <p className="mt-1 text-sm font-semibold">Master data &amp; approvals</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20">
          <div className="h-full w-3/4 rounded-full bg-mint-400" />
        </div>
        <p className="mt-2 text-[11px] text-brand-100">Next: attendance &amp; timetables</p>
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t border-slate-200 pt-4 dark:border-white/10">
        <Avatar name={user?.fullName ?? "ClassPulse"} size="sm" src={user?.avatarUrl} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
            {user?.fullName}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function UserMenu({ role }: { role: Role }) {
  const user = useAuthStore((state) => state.user);
  const clear = useAuthStore((state) => state.clear);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore network errors during sign-out.
    } finally {
      clear();
      navigate("/login", { replace: true });
    }
  };

  const profilePath = role === "admin" ? "/admin/settings" : "/teacher/profile";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-xl p-1 pr-2 transition-colors hover:bg-slate-100 dark:hover:bg-white/5"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar name={user?.fullName ?? "ClassPulse"} size="sm" src={user?.avatarUrl} />
        <span className="hidden text-left md:block">
          <span className="block max-w-[140px] truncate text-xs font-semibold text-slate-900 dark:text-white">
            {user?.fullName}
          </span>
          <span className="block text-[10px] capitalize text-slate-500 dark:text-slate-400">
            {user?.role}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "hidden h-4 w-4 text-slate-400 transition-transform md:block",
            open ? "rotate-180" : undefined,
          )}
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-60 animate-[rise-in_150ms_ease-out] rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-white/10 dark:bg-ink-800"
        >
          <div className="border-b border-slate-100 px-3 py-2.5 dark:border-white/10">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {user?.fullName}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
          </div>
          <Link
            to={profilePath}
            onClick={() => setOpen(false)}
            className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
            role="menuitem"
          >
            {role === "admin" ? (
              <Settings className="h-4 w-4" />
            ) : (
              <UserRound className="h-4 w-4" />
            )}
            {role === "admin" ? "School settings" : "My profile"}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            role="menuitem"
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function DashboardShell({ role, nav }: DashboardShellProps) {
  const sidebarOpen = useUiStore((state) => state.sidebarOpen);
  const setSidebarOpen = useUiStore((state) => state.setSidebarOpen);
  const pageTitle = usePageTitle(nav);

  return (
    <div className="min-h-dvh bg-[#f5f6fb] dark:bg-ink-950">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-slate-200/80 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-ink-900/70 lg:block">
        <SidebarContent role={role} nav={nav} />
      </aside>

      <Drawer open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <DrawerContent className="p-0">
          <DrawerTitle className="sr-only">Navigation</DrawerTitle>
          <SidebarContent role={role} nav={nav} />
        </DrawerContent>
      </Drawer>

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/75 backdrop-blur-xl dark:border-white/10 dark:bg-ink-950/80">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                {roleLabel[role]}
              </p>
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {pageTitle}
              </p>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <Badge variant="mint" className="hidden sm:inline-flex">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Phase 2
              </Badge>
              <ThemeToggle />
              <button
                type="button"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                aria-label="Notifications"
                title="Notifications arrive in a later phase"
              >
                <Bell className="h-[18px] w-[18px]" />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-brand-500 ring-2 ring-white dark:ring-ink-950" />
              </button>
              <div className="mx-1 hidden h-6 w-px bg-slate-200 dark:bg-white/10 sm:block" />
              <UserMenu role={role} />
            </div>
          </div>
        </header>

        <main className="px-4 pb-16 pt-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
