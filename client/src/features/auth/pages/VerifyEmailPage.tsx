import { useEffect, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2, MailCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCardShell } from "@/features/auth/components/AuthCardShell";
import { FormField } from "@/features/auth/components/FormField";
import { useVerifyEmailMutation } from "@/features/auth/hooks/useAuth";
import {
  verifyEmailSchema,
  type VerifyEmailFormValues,
} from "@/features/auth/schemas/auth.schemas";
import { normalizeApiError } from "@/services/api/errors";

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const verifyMutation = useVerifyEmailMutation();
  const autoTriggered = useRef(false);

  const queryToken = searchParams.get("token") ?? "";
  const queryEmail = searchParams.get("email") ?? "";

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<VerifyEmailFormValues>({
    resolver: zodResolver(verifyEmailSchema),
    defaultValues: {
      email: queryEmail,
      token: queryToken,
    },
  });

  useEffect(() => {
    if (queryToken && queryEmail && !autoTriggered.current) {
      autoTriggered.current = true;
      void verifyMutation
        .mutateAsync({ token: queryToken, email: queryEmail })
        .catch(() => undefined);
    }
  }, [queryEmail, queryToken, verifyMutation]);

  const onSubmit = async (values: VerifyEmailFormValues) => {
    try {
      await verifyMutation.mutateAsync(values);
    } catch {
      // Handled via verifyMutation.error
    }
  };

  const errorMessage = verifyMutation.error
    ? normalizeApiError(verifyMutation.error).message
    : null;

  return (
    <AuthCardShell
      title="Email verification"
      description="Confirm your email address to activate your ChatCollab account."
      footer={
        <Link to="/login" className="font-medium text-indigo-400 hover:text-indigo-300">
          Back to sign in
        </Link>
      }
    >
      {verifyMutation.isPending ? (
        <div
          role="status"
          className="flex flex-col items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-center text-xs text-[var(--text-secondary)]"
        >
          <Loader2 className="h-6 w-6 animate-spin text-indigo-400" aria-hidden="true" />
          <span>Verifying your email token…</span>
        </div>
      ) : null}

      {verifyMutation.isSuccess ? (
        <div
          role="status"
          className="space-y-4 rounded-[var(--radius-md)] border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-100"
        >
          <div className="flex items-center gap-2 font-medium text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Email verified successfully</span>
          </div>
          <p className="text-[var(--text-secondary)]">
            Your account is active and signed in.
          </p>
          <Button className="w-full" onClick={() => navigate("/app", { replace: true })}>
            Continue to workspace
          </Button>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-medium text-red-300">{errorMessage}</p>
            <p className="text-red-200/80">
              You can retry below with a valid token or{" "}
              <Link to="/register" className="underline hover:text-white">
                register again
              </Link>
              .
            </p>
          </div>
        </div>
      ) : null}

      {!verifyMutation.isSuccess ? (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormField id="verify-email" label="Email address" error={errors.email?.message}>
            <Input
              id="verify-email"
              type="email"
              placeholder="you@company.com"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
          </FormField>

          <FormField id="verify-token" label="Verification token" error={errors.token?.message}>
            <Input
              id="verify-token"
              placeholder="Paste token from verification email"
              aria-invalid={Boolean(errors.token)}
              {...register("token")}
            />
          </FormField>

          <Button
            type="submit"
            className="w-full"
            disabled={verifyMutation.isPending}
          >
            <MailCheck className="h-4 w-4" aria-hidden="true" />
            Verify email
          </Button>
        </form>
      ) : null}
    </AuthCardShell>
  );
}
