import type { LucideIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, LayoutDashboard, Wand2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuthStore } from "@/stores/authStore";
import { homeForRole } from "@/lib/format";

export interface ComingSoonProps {
  title: string;
  description: string;
  phase: string;
  icon: LucideIcon;
  bullets: string[];
}

export function ComingSoon({ title, description, phase, icon: Icon, bullets }: ComingSoonProps) {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={phase}
        title={title}
        description={description}
        actions={<Badge variant="neutral">In the blueprint</Badge>}
      />

      <div className="surface relative overflow-hidden p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-mint-500/10 blur-3xl" />

        <div className="relative max-w-2xl">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-mint-500 text-white shadow-lg shadow-brand-600/25">
            <Icon className="h-7 w-7" />
          </span>
          <Badge variant="brand" className="mt-5">
            <Wand2 className="h-3 w-3" />
            Coming in {phase}
          </Badge>
          <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Mapped, specified, and next in line.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            {description} The workflow, data model, and API for this screen are already documented
            in the project blueprint.
          </p>

          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {bullets.map((bullet) => (
              <li
                key={bullet}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-mint-500" />
                {bullet}
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap gap-3">
            <Button
              leftIcon={<LayoutDashboard className="h-4 w-4" />}
              onClick={() => navigate(homeForRole(user?.role ?? "teacher"))}
            >
              Back to dashboard
            </Button>
            <Button
              variant="outline"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => navigate(-1)}
            >
              Go back
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
