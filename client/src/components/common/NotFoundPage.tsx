import { Link } from "react-router";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusState } from "@/components/common/StatusState";

export function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4">
      <StatusState
        variant="empty"
        title="Page not found"
        description="The route you requested does not exist or may have moved."
        action={
          <Button asChild size="sm">
            <Link to="/">
              <Compass className="h-4 w-4" aria-hidden="true" />
              Return home
            </Link>
          </Button>
        }
      />
    </div>
  );
}
