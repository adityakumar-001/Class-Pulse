import { Navigate, Outlet, useLocation } from "react-router-dom";
import type { Role } from "@classpulse/shared";
import { FullPageLoader } from "@/components/shared/FullPageLoader";
import { homeForRole } from "@/lib/format";
import { useAuthStore } from "@/stores/authStore";

export function RequireAuth({ role }: { role?: Role }) {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (status === "booting") {
    return <FullPageLoader label="Restoring your session…" />;
  }

  if (status !== "authenticated" || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to="/403" replace />;
  }

  return <Outlet />;
}

export function GuestOnly() {
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);

  if (status === "booting") {
    return <FullPageLoader label="Checking your session…" />;
  }

  if (status === "authenticated" && user) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }

  return <Outlet />;
}
