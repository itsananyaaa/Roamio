import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-[rgba(244,239,230,0.12)] bg-[#141418] px-6 py-12 text-center",
        className
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#C9A96E]/30 bg-[#C9A96E]/10 text-[#C9A96E]">
        <Compass className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="font-display text-2xl font-medium text-[#F4EFE6]">
        {title}
      </h3>
      <p className="mt-2 max-w-md text-sm text-[#A8A095]">{description}</p>
      {actionLabel && onAction ? (
        <Button onClick={onAction} variant="secondary" className="mt-6">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
