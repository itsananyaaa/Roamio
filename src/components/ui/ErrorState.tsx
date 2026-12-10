import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = "Something shifted off-route",
  message,
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-red-400/25 bg-[#141418] px-6 py-10 text-center",
        className
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-red-400/30 bg-red-500/10 text-red-300">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="font-display text-2xl font-medium text-[#F4EFE6]">
        {title}
      </h3>
      <p className="mt-2 max-w-md text-sm text-[#A8A095]">{message}</p>
      {onRetry ? (
        <Button onClick={onRetry} variant="outline" className="mt-5">
          Try again
        </Button>
      ) : null}
    </div>
  );
}
