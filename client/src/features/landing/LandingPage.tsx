import { Link } from "react-router";
import {
  ArrowRight,
  Bell,
  CheckSquare,
  Hash,
  Lock,
  MessageSquare,
  Paperclip,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth.store";

const PRODUCT_FEATURES = [
  {
    icon: Hash,
    title: "Structured channels & threads",
    description:
      "Organize public announcements and private team streams with threaded replies, reactions, and pinned decisions.",
  },
  {
    icon: MessageSquare,
    title: "Direct messaging & presence",
    description:
      "Start one-to-one conversations across your workspace with live online status, typing cues, and read receipts.",
  },
  {
    icon: CheckSquare,
    title: "Channel-scoped task boards",
    description:
      "Turn channel discussions into trackable tasks with status columns, priorities, assignees, and due dates.",
  },
  {
    icon: Paperclip,
    title: "Validated file sharing",
    description:
      "Preview images, PDFs, audio, and video attachments up to 10 MB with upload progress and retry recovery.",
  },
  {
    icon: Search,
    title: "Instant workspace search",
    description:
      "Jump straight to messages, files, channels, teammates, and tasks with Ctrl/Cmd+K.",
  },
  {
    icon: Bell,
    title: "Actionable notifications",
    description:
      "Stay on top of mentions, channel invites, and task assignments with granular notification controls.",
  },
];

export function LandingPage() {
  const status = useAuthStore((s) => s.status);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      <section className="mx-auto max-w-3xl text-center">
        <Badge className="mb-4">Team Communication &amp; Execution</Badge>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-5xl">
          Focused collaboration for fast-moving product teams.
        </h1>
        <p className="mt-4 text-base text-[var(--text-secondary)] sm:text-lg">
          ChatCollab brings real-time channels, direct messages, file sharing, and channel tasks into one calm, dark-first workspace.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {status === "authenticated" ? (
            <Button asChild size="lg">
              <Link to="/app">
                Continue to workspace
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <>
              <Button asChild size="lg">
                <Link to="/register">
                  Create workspace account
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link to="/login">Sign in to existing workspace</Link>
              </Button>
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="features-heading" className="mt-16 sm:mt-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="features-heading" className="text-xl font-semibold tracking-tight">
              Built for signal over noise
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Permission-aware workspaces with clear roles for Owners, Managers, and Members.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Lock className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
            <span>Role-based access &amp; verified sessions</span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCT_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card
                key={feature.title}
                className="transition-colors hover:border-[var(--border-strong)]"
              >
                <CardHeader className="pb-3">
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-soft)] text-indigo-300">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <CardTitle className="text-sm">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-xs leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
