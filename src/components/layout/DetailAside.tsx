import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useIsPhone } from "@/hooks/use-phone";

/**
 * The details panel on the right of a page. It opens by growing from the edge while its glass card
 * slides in, closes the same way in reverse, and cross-fades when another item is picked. The page
 * beside it narrows with the panel instead of jumping.
 */
export function DetailAside({
  openId,
  label,
  children,
}: {
  /** The item to show, or null when the panel is closed. */
  openId: string | null;
  label: string;
  children: (id: string) => ReactNode;
}) {
  // Keeps showing the last item while the panel animates closed.
  const [shownId, setShownId] = useState(openId);
  const [closing, setClosing] = useState(false);
  const phone = useIsPhone();
  if (openId !== null && (openId !== shownId || closing)) {
    setShownId(openId);
    setClosing(false);
  } else if (openId === null && shownId !== null && !closing) {
    setClosing(true);
  }
  if (shownId === null) return null;

  // A phone has no room beside the page: the details cover the screen instead.
  if (phone) {
    if (closing) {
      setShownId(null);
      setClosing(false);
      return null;
    }
    return (
      <aside
        aria-label={label}
        className="safe-top safe-bottom fixed inset-0 z-40 bg-black/40 p-2 backdrop-blur-sm"
      >
        <div
          key={shownId}
          className="glass-strong animate-enter h-full overflow-clip rounded-(--radius-card)"
        >
          {children(shownId)}
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label={label}
      className={cn(
        "shrink-0 overflow-clip",
        closing ? "animate-aside-out pointer-events-none" : "animate-aside-in",
      )}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && closing) {
          setShownId(null);
          setClosing(false);
        }
      }}
    >
      <div className="h-full w-[404px] pl-1">
        <div
          key={shownId}
          className={cn(
            "glass h-full overflow-clip rounded-(--radius-card)",
            !closing && "animate-panel-in",
          )}
        >
          {children(shownId)}
        </div>
      </div>
    </aside>
  );
}
