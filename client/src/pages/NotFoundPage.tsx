import { useNavigate } from "react-router-dom";
import { ArrowLeft, Compass, Home } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Logo } from "@/components/shared/Logo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-dvh bg-[#f5f6fb] dark:bg-ink-950">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="mx-auto flex max-w-xl flex-col items-center px-5 py-16 text-center sm:py-24">
        <div className="relative">
          <span className="font-display text-[110px] font-extrabold leading-none tracking-tighter text-slate-200 dark:text-white/10 sm:text-[150px]">
            404
          </span>
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-mint-500 text-white shadow-xl shadow-brand-600/25">
              <Compass className="h-8 w-8" />
            </span>
          </span>
        </div>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          This page isn&apos;t on the timetable
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          The link may be outdated, or the page is still being built. Head back to familiar ground.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button leftIcon={<Home className="h-4 w-4" />} onClick={() => navigate("/")}>
            Go to home
          </Button>
          <Button
            variant="outline"
            leftIcon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate(-1)}
          >
            Go back
          </Button>
        </div>
      </main>
    </div>
  );
}
