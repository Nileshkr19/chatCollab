import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCardShell } from "@/features/auth/components/AuthCardShell";
import { FormField } from "@/features/auth/components/FormField";
import { useRegisterMutation } from "@/features/auth/hooks/useAuth";
import {
  registerSchema,
  type RegisterFormValues,
} from "@/features/auth/schemas/auth.schemas";
import { normalizeApiError } from "@/services/api/errors";

export function RegisterPage() {
  const registerMutation = useRegisterMutation();
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      await registerMutation.mutateAsync({
        firstName: values.firstName,
        lastName: values.lastName,
        username: values.username,
        email: values.email,
        password: values.password,
      });
      setSubmittedEmail(values.email);
    } catch {
      // Handled via registerMutation.error
    }
  };

  const serverError = registerMutation.error
    ? normalizeApiError(registerMutation.error).message
    : null;

  if (submittedEmail) {
    const verifyHref = `/verify-email?email=${encodeURIComponent(submittedEmail)}`;

    return (
      <AuthCardShell
        title="Check your email"
        description="Complete email verification to activate your ChatCollab account."
        footer={
          <Link to="/login" className="font-medium text-indigo-400 hover:text-indigo-300">
            Back to sign in
          </Link>
        }
      >
        <div
          role="status"
          className="space-y-3 rounded-[var(--radius-md)] border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-100"
        >
          <div className="flex items-center gap-2 font-medium text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Verification email dispatched</span>
          </div>
          <p className="text-[var(--text-secondary)]">
            We sent a 15-minute verification link to{" "}
            <strong className="text-[var(--text-primary)]">{submittedEmail}</strong>.
          </p>
        </div>

        <Button asChild variant="secondary" className="w-full">
          <Link to={verifyHref}>Enter verification code manually</Link>
        </Button>
      </AuthCardShell>
    );
  }

  return (
    <AuthCardShell
      title="Create your account"
      description="Start collaborating across channels, direct messages, and tasks."
      footer={
        <span>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-indigo-400 hover:text-indigo-300">
            Sign in
          </Link>
        </span>
      }
    >
      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            id="reg-firstName"
            label="First name"
            error={errors.firstName?.message}
          >
            <Input
              id="reg-firstName"
              autoComplete="given-name"
              placeholder="Aarav"
              aria-invalid={Boolean(errors.firstName)}
              aria-describedby={errors.firstName ? "reg-firstName-error" : undefined}
              {...register("firstName")}
            />
          </FormField>

          <FormField
            id="reg-lastName"
            label="Last name"
            error={errors.lastName?.message}
          >
            <Input
              id="reg-lastName"
              autoComplete="family-name"
              placeholder="Mehta"
              aria-invalid={Boolean(errors.lastName)}
              aria-describedby={errors.lastName ? "reg-lastName-error" : undefined}
              {...register("lastName")}
            />
          </FormField>
        </div>

        <FormField
          id="reg-username"
          label="Username"
          hint="3–30 characters: letters, numbers, underscores"
          error={errors.username?.message}
        >
          <Input
            id="reg-username"
            autoComplete="username"
            placeholder="aarav_mehta"
            aria-invalid={Boolean(errors.username)}
            aria-describedby={errors.username ? "reg-username-error" : "reg-username-hint"}
            {...register("username")}
          />
        </FormField>

        <FormField id="reg-email" label="Work email" error={errors.email?.message}>
          <Input
            id="reg-email"
            type="email"
            autoComplete="email"
            placeholder="aarav@company.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "reg-email-error" : undefined}
            {...register("email")}
          />
        </FormField>

        <FormField
          id="reg-password"
          label="Password"
          hint="At least 8 characters with uppercase, lowercase, and a number"
          error={errors.password?.message}
        >
          <Input
            id="reg-password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "reg-password-error" : "reg-password-hint"}
            {...register("password")}
          />
        </FormField>

        <FormField
          id="reg-confirm"
          label="Confirm password"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="reg-confirm"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            aria-invalid={Boolean(errors.confirmPassword)}
            aria-describedby={errors.confirmPassword ? "reg-confirm-error" : undefined}
            {...register("confirmPassword")}
          />
        </FormField>

        <Button
          type="submit"
          className="w-full"
          disabled={registerMutation.isPending}
        >
          {registerMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Creating account…
            </>
          ) : (
            "Create account"
          )}
        </Button>
      </form>
    </AuthCardShell>
  );
}
