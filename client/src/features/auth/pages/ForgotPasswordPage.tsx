import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCardShell } from "@/features/auth/components/AuthCardShell";
import { FormField } from "@/features/auth/components/FormField";
import {
  useForgotPasswordMutation,
  useResendForgotPasswordMutation,
} from "@/features/auth/hooks/useAuth";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from "@/features/auth/schemas/auth.schemas";
import { normalizeApiError } from "@/services/api/errors";

export function ForgotPasswordPage() {
  const forgotMutation = useForgotPasswordMutation();
  const resendMutation = useResendForgotPasswordMutation();
  const [sentEmail, setSentEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    try {
      await forgotMutation.mutateAsync(values.email);
      setSentEmail(values.email);
    } catch {
      // Handled via mutation error
    }
  };

  const handleResend = async () => {
    if (!sentEmail) return;
    try {
      await resendMutation.mutateAsync(sentEmail);
    } catch {
      // Handled via mutation error
    }
  };

  const errorMessage = forgotMutation.error
    ? normalizeApiError(forgotMutation.error).message
    : null;

  return (
    <AuthCardShell
      title="Reset your password"
      description="Enter your account email and we will send password reset instructions."
      footer={
        <Link to="/login" className="font-medium text-indigo-400 hover:text-indigo-300">
          Back to sign in
        </Link>
      }
    >
      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      {sentEmail ? (
        <div className="space-y-4">
          <div
            role="status"
            className="space-y-2 rounded-[var(--radius-md)] border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-100"
          >
            <div className="flex items-center gap-2 font-medium text-emerald-300">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Reset instructions sent</span>
            </div>
            <p className="text-[var(--text-secondary)]">
              If an account exists for <strong className="text-[var(--text-primary)]">{sentEmail}</strong>, a reset link has been sent.
            </p>
          </div>

          <Button
            variant="secondary"
            className="w-full"
            onClick={handleResend}
            disabled={resendMutation.isPending}
          >
            {resendMutation.isPending ? "Resending…" : "Resend reset email"}
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField id="forgot-email" label="Email address" error={errors.email?.message}>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
          </FormField>

          <Button
            type="submit"
            className="w-full"
            disabled={forgotMutation.isPending}
          >
            {forgotMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Sending reset link…
              </>
            ) : (
              "Send reset link"
            )}
          </Button>
        </form>
      )}
    </AuthCardShell>
  );
}
