import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Check, KeyRound, ShieldCheck } from "lucide-react";
import { changePasswordSchema, type ChangePasswordInput } from "@classpulse/shared";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { authApi } from "@/features/auth/api";
import { errorMessage } from "@/lib/errors";
import { toast } from "@/stores/toastStore";

export function PasswordCard({ className }: { className?: string }) {
  const [passwordSaved, setPasswordSaved] = useState(false);

  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  const mutation = useMutation({
    mutationFn: (input: ChangePasswordInput) => authApi.changePassword(input),
    onSuccess: (result) => {
      toast.success("Password updated", result.message);
      form.reset();
      setPasswordSaved(true);
      setTimeout(() => setPasswordSaved(false), 2500);
    },
    onError: (error) => toast.error("Could not change the password", errorMessage(error)),
  });

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-brand-500" />
          Change password
        </CardTitle>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Updating your password signs out every other device.
        </p>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          className="space-y-3"
          noValidate
        >
          <Input
            label="Current password"
            type="password"
            autoComplete="current-password"
            error={form.formState.errors.currentPassword?.message}
            {...form.register("currentPassword")}
          />
          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            error={form.formState.errors.newPassword?.message}
            {...form.register("newPassword")}
          />
          <Input
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            error={form.formState.errors.confirmNewPassword?.message}
            {...form.register("confirmNewPassword")}
          />
          <p className="text-[11px] leading-relaxed text-slate-400">
            At least 8 characters with an uppercase letter, a lowercase letter, and a number.
          </p>
          <Button type="submit" variant="outline" className="w-full" loading={mutation.isPending}>
            {passwordSaved ? (
              <>
                <Check className="h-4 w-4 text-emerald-500" />
                Password updated
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Update password
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
