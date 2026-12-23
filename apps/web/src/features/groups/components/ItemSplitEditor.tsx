import { Check, Plus, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { formatCurrency } from "@/shared/lib/format";
import type { GroupMember } from "../hooks/useGroups";
import {
  blankItem,
  type BillDraft,
  type ItemDraft,
  type reviewItems,
} from "../lib/itemDraft";

type Props = {
  draft: BillDraft;
  change: (draft: BillDraft) => void;
  members: GroupMember[];
  review: ReturnType<typeof reviewItems>;
  attempted: boolean;
};

export function ItemSplitEditor({
  draft,
  change,
  members,
  review,
  attempted,
}: Props) {
  const { items } = draft;
  const { errors, subtotal, total, splits } = review;
  const patch = (index: number, data: Partial<ItemDraft>) =>
    change({
      ...draft,
      items: items.map((row, i) => (i === index ? { ...row, ...data } : row)),
    });
  const invalid = (field: string) => attempted && errors.has(field);
  const error = (field: string) =>
    invalid(field) && (
      <span
        role="alert"
        className="text-xs font-medium text-destructive"
        id={field || "bill-error"}
      >
        {errors.get(field)}
      </span>
    );

  return (
    <div className="grid min-w-0 gap-4">
      {items.map((item, index) => {
        const prefix = `items.${index}.`;
        const all = item.people.length === members.length;
        const name = prefix + "name";
        const price = prefix + "price";
        const people = prefix + "people";
        return (
          <div
            key={item.id}
            className="grid min-w-0 gap-2 border-t border-border pt-4"
            role="group"
            aria-label={`Item ${index + 1}`}
          >
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(5.5rem,32%)_auto] items-end gap-2">
              <label>
                Item {index + 1}
                <Input
                  id={item.id}
                  maxLength={100}
                  placeholder="e.g. Pizza"
                  value={item.name}
                  aria-invalid={invalid(name)}
                  aria-describedby={invalid(name) ? name : undefined}
                  onChange={(e) => patch(index, { name: e.target.value })}
                />
              </label>
              <label>
                Price (₹)
                <Input
                  inputMode="decimal"
                  placeholder="0.00"
                  value={item.price}
                  aria-invalid={invalid(price)}
                  aria-describedby={invalid(price) ? price : undefined}
                  onChange={(e) => patch(index, { price: e.target.value })}
                />
              </label>
              {items.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  aria-label={`Remove item ${index + 1}`}
                  onClick={() =>
                    change({
                      ...draft,
                      items: items.filter((row) => row !== item),
                    })
                  }
                >
                  <Trash2 />
                </Button>
              )}
            </div>
            {error(name)}
            {error(price)}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {item.people.length
                  ? `Shared by ${item.people.length} of ${members.length}`
                  : "Who shared this?"}
              </span>
              <button
                type="button"
                className="min-h-11 text-sm font-medium underline-offset-4 hover:underline"
                aria-invalid={invalid(people)}
                aria-describedby={invalid(people) ? people : undefined}
                onClick={() =>
                  patch(index, { people: all ? [] : members.map((m) => m.id) })
                }
              >
                {all ? "Clear all" : "Everyone"}
              </button>
            </div>
            <div className="flex min-w-0 flex-wrap gap-2">
              {members.map((member) => {
                const selected = item.people.includes(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    aria-pressed={selected}
                    className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm font-medium wrap-anywhere transition-colors hover:border-ring aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                    onClick={() =>
                      patch(index, {
                        people: selected
                          ? item.people.filter((id) => id !== member.id)
                          : [...item.people, member.id],
                      })
                    }
                  >
                    {selected ? (
                      <Check size={15} aria-hidden="true" />
                    ) : (
                      <Plus size={15} aria-hidden="true" />
                    )}
                    {member.name}
                  </button>
                );
              })}
            </div>
            {error(people)}
          </div>
        );
      })}
      <Button
        type="button"
        variant="outline"
        className="h-11"
        onClick={() => {
          const item = blankItem();
          change({ ...draft, items: [...items, item] });
          requestAnimationFrame(() =>
            document.getElementById(item.id)?.focus(),
          );
        }}
      >
        <Plus /> Add item
      </Button>
      <div className="grid grid-cols-2 gap-3">
        {(["tax", "tip"] as const).map((field) => (
          <label key={field}>
            {field === "tax" ? "Tax" : "Tip"} (₹)
            <Input
              inputMode="decimal"
              placeholder="0.00"
              value={draft[field]}
              aria-invalid={invalid(field)}
              aria-describedby={invalid(field) ? field : undefined}
              onChange={(e) => change({ ...draft, [field]: e.target.value })}
            />
            {error(field)}
          </label>
        ))}
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Tax and tip are split in proportion to each person’s items.
      </p>
      <div
        className="grid gap-2 border-t border-border pt-4 text-sm tabular-nums"
        aria-live="polite"
      >
        <p className="flex justify-between gap-3 text-muted-foreground">
          Subtotal <span>{formatCurrency(subtotal / 100)}</span>
        </p>
        <p className="flex justify-between gap-3 font-semibold">
          Bill total <span>{formatCurrency(total / 100)}</span>
        </p>
        {error("")}
        {splits.length > 0 && (
          <h3 className="mt-2 font-semibold">Each person’s share</h3>
        )}
        {splits.map((s) => (
          <p key={s.userId} className="flex justify-between gap-3">
            <span className="wrap-anywhere">
              {members.find((m) => m.id === s.userId)?.name ?? "Former member"}
            </span>
            <span>{formatCurrency(s.amount / 100)}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
