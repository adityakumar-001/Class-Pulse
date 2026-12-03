import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AtSign, KeyRound, Mail, Phone, Save, ShieldCheck } from "lucide-react";
import {
  accountUpdateSchema,
  type AccountUpdateInput,
  type AuthUser,
  type ProfileAccountResult,
  type TeacherProfileData,
} from "@classpulse/shared";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { profileApi } from "@/features/profile/api";
import { errorMessage } from "@/lib/errors";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "@/stores/toastStore";

export function AccountSecurityCard({ user, className }: { user: AuthUser; className?: string }) {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((state) => state.setUser);

  const form = useForm<AccountUpdateInput>({
    resolver: zodResolver(accountUpdateSchema),
    values: {
      email: user.email,
      phone: user.phone,
      currentPassword: "",
    },
    mode: "onChange",
  });

  const email = form.watch("email");
  const phone = form.watch("phone");
  const identifierChanged = email !== user.email || phone !== user.phone;

  const applyResult = (result: ProfileAccountResult) => {
    setUser(result.user);
    queryClient.setQueryData<TeacherProfileData | undefined>(["profile", "me"], (current) =>
      current ? { ...current, user: result.user } : current,
    );
    form.reset({
      email: result.user.email,
      phone: result.user.phone,
      currentPassword: "",
    });
  };

  const mutation = useMutation({
    mutationFn: (input: AccountUpdateInput) => profileApi.updateAccount(input),
    onSuccess: (result) => {
      applyResult(result);
      toast.success("Sign-in details updated", result.message);
    },
    onError: (error) => toast.error("Could not update sign-in details", errorMessage(error)),
  });

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-brand-500" />
          Sign-in details
        </CardTitle>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          You can sign in with either your email address or your linked mobile number. Saving a
          change signs out every other device.
        </p>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          className="space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Login email"
              type="email"
              autoComplete="email"
              leftIcon={<Mail className="h-4 w-4" />}
              error={form.formState.errors.email?.message}
              {...form.register("email")}
            />
            <Input
              label="Linked mobile number"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              leftIcon={<Phone className="h-4 w-4" />}
              hint="10-digit Indian mobile number."
              error={form.formState.errors.phone?.message}
              {...form.register("phone")}
            />
          </div>

          <Input
            label="Current password"
            type="password"
            autoComplete="current-password"
            leftIcon={<KeyRound className="h-4 w-4" />}
            hint="Required to confirm a change to your sign-in details."
            error={form.formState.errors.currentPassword?.message}
            {...form.register("currentPassword")}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-white/10">
            <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
              <AtSign className="h-3.5 w-3.5" />
              Keep at least one of these identifiers reachable.
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  form.reset({ email: user.email, phone: user.phone, currentPassword: "" })
                }
              >
                Reset
              </Button>
              <Button
                type="submit"
                loading={mutation.isPending}
                disabled={!identifierChanged || !form.formState.isDirty}
              >
                <Save className="h-4 w-4" />
                Save sign-in details
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
