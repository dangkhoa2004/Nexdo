import { useState } from "react";
import { Checkbox, ConfirmDialog } from "@/components/ui/primitives";
import { useMessages } from "@/i18n/react";
import { taskMessages } from "./messages";

export function CompletionCheckbox({
  title,
  checked,
  onChange,
  due,
  disabled,
  round,
}: {
  title: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  due?: string | null | undefined;
  disabled?: boolean | undefined;
  round?: boolean;
}) {
  const [pending, setPending] = useState<boolean | null>(null);
  const { row, detail } = useMessages(taskMessages);
  const action = checked ? detail.reopen : detail.complete;
  return (
    <>
      <Checkbox
        round={!!round}
        disabled={!!disabled}
        label={checked ? row.reopen(title) : row.complete(title)}
        checked={checked}
        onCheckedChange={setPending}
      />
      {pending !== null && pending !== checked && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setPending(null);
          }}
          title={action + "?"}
          description={due ? `${title} · ${due}` : title}
          confirmLabel={action}
          onConfirm={() => onChange(pending)}
        />
      )}
    </>
  );
}
