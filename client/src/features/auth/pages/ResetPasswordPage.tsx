import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCardShell } from "@/features/auth/components/AuthCardShell";
import { FormField } from "@/features/auth/components/FormField";
import { useResetPasswordMutation } from "@/features/auth/hooks/useAuth";
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "@/features/auth/schemas/auth.schemas";
import { normalizeApiError } from "@/services/api/errors";

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const resetMutation = useResetPasswordMutation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      email: searchParams.get("email") ?? "",
      token: searchParams.get("token") ?? "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    try {
      await resetMutation.mutateAsync({
        email: values.email,
        token: values.token,
        password: values.password,
      });
    } catch {
      // Handled via mutation error
    }
  };

  const errorMessage = resetMutation.error
    ? normalizeApiError(resetMutation.error).message
    : null;

  return (
    <AuthCardShell
      title="Set a new password"
      description="Choose a strong password for your ChatCollab account."
      footer={
        <Link to="/login" className="font-medium text-indigo-400 hover:text-indigo-300">
          Back to sign in
        </Link>
      }
    >
      {resetMutation.isSuccess ? (
        <div
          role="status"
          className="space-y-4 rounded-[var(--radius-md)] border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-100"
        >
          <div className="flex items-center gap-2 font-medium text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Password updated</span>
          </div>
          <p className="text-[var(--text-secondary)]">
            Your password has been reset. You can now sign in with your new password.
          </p>
          <Button asChild className="w-full">
            <Link to="/login">Continue to sign in</Link>
          </Button>
        </div>
      ) : (
        <>
          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[var(--radius-md)] border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <FormField id="reset-email" label="Email address" error={errors.email?.message}>
              <Input
                id="reset-email"
                type="email"
                placeholder="you@company.com"
                aria-invalid={Boolean(errors.email)}
                {...register("email")}
              />
            </FormField>

            <FormField id="reset-token" label="Reset token" error={errors.token?.message}>
              <Input
                id="reset-token"
                placeholder="Paste reset token"
                aria-invalid={Boolean(errors.token)}
                {...register("token")}
              />
            </FormField>

            <FormField
              id="reset-password"
              label="New password"
              hint="At least 8 characters with uppercase, lowercase, and a number"
              error={errors.password?.message}
            >
              <Input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
            </FormField>

            <FormField
              id="reset-confirm"
              label="Confirm new password"
              error={errors.confirmPassword?.message}
            >
              <Input
                id="reset-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="••••••••"
                aria-invalid={Boolean(errors.confirmPassword)}
                {...register("confirmPassword")}
              />
            </FormField>

            <Button
              type="submit"
              className="w-full"
              disabled={resetMutation.isPending}
            >
              {resetMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Updating password…
                </>
              ) : (
                "Reset password"
              )}
            </Button>
          </form>
        </>
      )}
    </AuthCardShell>
  );
}
