import { isDemo } from "@/features/demo/mode";
import { useState, type FormEvent } from "react";
import {
  allocatePaise,
  createExpenseSchema,
  itemizationSchema,
  VPA_REGEX,
  type CreateExpenseInput,
} from "@fettl/shared";
import { format } from "date-fns";
import { ItemSplitEditor } from "./ItemSplitEditor";
import { itemDraft, reviewItems } from "../lib/itemDraft";
import { toast } from "sonner";
import { useUpdateProfile, useUserProfile } from "@/shared/hooks/useUser";
import { useUpload } from "@/shared/hooks/useUpload";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/shared/components/ui/dialog";
import { formatCurrency } from "@/shared/lib/format";
import { useAddExpense } from "../hooks/useExpense";
import { useUpdateExpense } from "../hooks/useExpenseActions";
import type { GroupMember, GroupExpense } from "../hooks/useGroups";

type Method = CreateExpenseInput["splitMethod"];
const methods: Record<Method, string> = {
  EQUAL: "Equally",
  EXACT: "Exact amounts",
  PERCENTAGE: "By percentage",
  SHARES: "By shares",
  ITEMIZED: "By item",
};
const categories = createExpenseSchema.shape.category.removeDefault().options;
const cents = (input: string) => Math.round(Number(input) * 100);
type Props = {
  isOpen: boolean;
  onClose: () => void;
  groupId: string;
  groupName: string;
  members: GroupMember[];
  expense?: GroupExpense;
};

function splitExpense(
  method: Method,
  amount: number,
  people: string[],
  values: Record<string, string>,
) {
  if (!people.length) throw new Error("Choose at least one participant.");
  const inputs = people.map((id) => Number(values[id] || 0));
  if (inputs.some((value) => !Number.isFinite(value) || value < 0))
    throw new Error("Enter a valid value for each participant.");
  if (method === "EXACT") {
    const parts = people.map((userId) => ({
      userId,
      amount: cents(values[userId] || "0"),
    }));
    if (parts.reduce((sum, s) => sum + s.amount, 0) !== amount)
      throw new Error("The individual amounts must add up to the bill.");
    return parts;
  }
  const weights =
    method === "EQUAL"
      ? people.map(() => 1)
      : method === "PERCENTAGE"
        ? inputs.map((v) => Math.round(v * 100))
        : inputs;
  if (method === "PERCENTAGE" && weights.reduce((a, b) => a + b, 0) !== 10000)
    throw new Error("Percentages must total 100%.");
  if (
    method === "SHARES" &&
    weights.some((v) => !Number.isSafeInteger(v) || v < 1)
  )
    throw new Error("Enter at least one whole share for each participant.");
  const parts = allocatePaise(amount, weights);
  return people.map((userId, i) => ({
    userId,
    amount: parts[i],
    ...(method === "PERCENTAGE"
      ? { percentage: weights[i] / 100 }
      : method === "SHARES"
        ? { shares: weights[i] }
        : {}),
  }));
}

export function AddExpenseModal({
  isOpen,
  onClose,
  groupId,
  groupName,
  members,
  expense,
}: Props) {
  const { data: me } = useUserProfile();
  const updateProfile = useUpdateProfile();
  const add = useAddExpense(groupId);
  const update = useUpdateExpense(groupId);
  const upload = useUpload(groupId);
  const [title, setTitle] = useState(expense?.title ?? "");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [payer, setPayer] = useState(expense?.paidById ?? me?.id ?? "");
  const [category, setCategory] = useState(expense?.category ?? "OTHER");
  const [date, setDate] = useState(
    format(expense ? new Date(expense.date) : new Date(), "yyyy-MM-dd"),
  );
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [receipt, setReceipt] = useState(expense?.receiptUrl ?? "");
  // Older receipts have only the final per-person amounts.
  const [method, setMethod] = useState<Method>(
    expense?.itemization ? "ITEMIZED" : expense ? "EXACT" : "EQUAL",
  );
  const [people, setPeople] = useState(
    expense?.splits.map((s) => s.userId) ?? members.map((m) => m.id),
  );
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(
      expense?.splits.map((s) => [s.userId, String(s.amount)]) ?? [],
    ),
  );
  const [draft, setDraft] = useState(() => itemDraft(expense?.itemization));
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState("");
  const [upiDraft, setUpiDraft] = useState("");
  const [upiError, setUpiError] = useState("");
  const [upiInputOpen, setUpiInputOpen] = useState(false);
  const [upiDismissed, setUpiDismissed] = useState(false);
  const busy = add.isPending || update.isPending || upload.isUploading || updateProfile.isPending;
  const selectedPayer =
    payer ||
    (me && members.some((member) => member.id === me.id) ? me.id : "");
  const suggestUpi =
    !isDemo && !expense && !upiDismissed && me && selectedPayer === me.id && !me.vpa;
  const review = method === "ITEMIZED" ? reviewItems(draft) : null;
  const total = review ? review.total : cents(amount);
  let parts: CreateExpenseInput["splits"] = [];
  let splitError = "";
  try {
    parts = review ? review.splits : splitExpense(method, total, people, values);
  } catch (err) {
    splitError = err instanceof Error ? err.message : "Check your split.";
  }
  function saveUpi() {
    const vpa = upiDraft.trim();
    if (!VPA_REGEX.test(vpa)) {
      setUpiError("Enter a UPI ID in the format name@bank.");
      return;
    }
    setUpiError("");
    updateProfile.mutate(
      { vpa },
      {
        onSuccess: () => {
          setUpiInputOpen(false);
          toast.success("UPI ID saved");
        },
        onError: () => setUpiError("Couldn't save your UPI ID. Try again."),
      },
    );
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (review && !review.itemization) {
      setAttempted(true);
      const form = event.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (splitError) {
      setError(splitError);
      return;
    }
    const timestamp =
      expense && date === format(new Date(expense.date), "yyyy-MM-dd")
        ? expense.date
        : new Date(date + "T12:00:00").toISOString();
    const result = createExpenseSchema.safeParse({
      title,
      amount: total,
      paidById: selectedPayer,
      splits: parts,
      splitMethod: method,
      itemization: review?.itemization,
      date: timestamp,
      category,
      notes: notes.trim(),
      receiptUrl: receipt || undefined,
    });
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    if (expense) {
      const moneyChanged =
        (method !== "EXACT" && method !== "ITEMIZED") ||
        JSON.stringify(review?.itemization) !== JSON.stringify(itemizationSchema.safeParse(expense.itemization).data) ||
        total !== Math.round(expense.amount * 100) ||
        selectedPayer !== expense.paidById ||
        parts.length !== expense.splits.length ||
        parts.some(
          (p) =>
            !expense.splits.some(
              (s) =>
                s.userId === p.userId &&
                Math.round(s.amount * 100) === p.amount,
            ),
        );
      const data = moneyChanged
        ? result.data
        : {
            title: result.data.title,
            category: result.data.category,
            date: timestamp,
            notes: notes.trim(),
          };
      update.mutate(
        {
          expenseId: expense.id,
          data: { ...data, receiptUrl: receipt || null },
        },
        { onSuccess: onClose },
      );
    } else add.mutate(result.data, { onSuccess: onClose });
  }
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent className="p-4 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle>{expense ? "Edit expense" : "Add expense"}</DialogTitle>
          <DialogDescription>{groupName}</DialogDescription>
        </DialogHeader>
        <form className="expense-editor min-w-0" onSubmit={submit}>
          <label>
            What was it for?
            <Input
              required
              maxLength={100}
              value={title}
              placeholder="Dinner, groceries, train tickets…"
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <div className="editor-pair">
            <label>
              {review ? "Calculated total (₹)" : "Amount (₹)"}
              <Input
                required
                type="number"
                min=".01"
                max="21474836.47"
                step=".01"
                readOnly={method === "ITEMIZED"}
                value={
                  method === "ITEMIZED" ? (total / 100).toFixed(2) : amount
                }
                placeholder="0.00"
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <label>
              Paid by
              <select required value={selectedPayer} onChange={(e) => setPayer(e.target.value)}>
                <option value="" disabled>Choose payer</option>
                {members.map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {suggestUpi && (
            <div className="rounded-lg border border-border bg-muted/35 px-4 py-3">
              <p className="text-sm font-medium">Make settling up easier</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Add your UPI ID so group members can pay you directly from their UPI app.
              </p>
              {upiInputOpen ? (
                <div className="mt-3 grid gap-2">
                  <label htmlFor="expense-upi" className="text-xs font-medium">Your UPI ID</label>
                  <div className="flex gap-2">
                    <Input
                      id="expense-upi"
                      value={upiDraft}
                      onChange={(event) => {
                        setUpiDraft(event.target.value);
                        setUpiError("");
                      }}
                      placeholder="yourname@upi"
                      autoCapitalize="none"
                      autoComplete="off"
                      maxLength={321}
                      aria-invalid={Boolean(upiError)}
                      aria-describedby={upiError ? "expense-upi-error" : undefined}
                    />
                    <Button type="button" size="sm" disabled={busy} onClick={saveUpi}>
                      {updateProfile.isPending ? "Saving…" : "Save"}
                    </Button>
                  </div>
                  {upiError && <p id="expense-upi-error" className="text-xs text-destructive" role="alert">{upiError}</p>}
                </div>
              ) : (
                <div className="mt-3 flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setUpiInputOpen(true)}>
                    Add UPI ID
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setUpiDismissed(true)}>
                    Later
                  </Button>
                </div>
              )}
            </div>
          )}
          <fieldset className={review ? "by-item" : undefined}>
            <legend>Split the bill</legend>
            <label>
              Split method
              <select
                value={method}
                onChange={(e) => {
                  setMethod(e.target.value as Method);
                  setAttempted(false);
                  setValues({});
                  setError("");
                }}
              >
                {Object.entries(methods).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {!review ? (
              <div className="editor-members">
                {members.map((m) => (
                  <div key={m.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={people.includes(m.id)}
                        onChange={(e) =>
                          setPeople(
                            e.target.checked
                              ? [...people, m.id]
                              : people.filter((id) => id !== m.id),
                          )
                        }
                      />
                      {m.name}
                    </label>
                    {people.includes(m.id) &&
                      (method === "EQUAL" ? (
                        <span>
                          {formatCurrency(
                            (parts.find((s) => s.userId === m.id)?.amount ??
                              0) / 100,
                          )}
                        </span>
                      ) : (
                        <Input
                          aria-label={`${m.name}, ${methods[method]}`}
                          type="number"
                          min={method === "SHARES" ? 1 : 0}
                          step={method === "SHARES" ? 1 : ".01"}
                          max={method === "PERCENTAGE" ? 100 : undefined}
                          required
                          value={values[m.id] ?? ""}
                          onChange={(e) =>
                            setValues({ ...values, [m.id]: e.target.value })
                          }
                        />
                      ))}
                  </div>
                ))}
              </div>
            ) : (
              <ItemSplitEditor
                draft={draft}
                change={setDraft}
                members={members}
                review={review}
                attempted={attempted}
              />
            )}
          </fieldset>
          <details>
            <summary>{isDemo ? "Category, date and notes" : "Category, date, notes and receipt"}</summary>
            <div className="editor-pair">
              <label>
                Category
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c.charAt(0) + c.slice(1).toLowerCase()}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Date
                <Input
                  required
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
            </div>
            <label>
              Notes
              <textarea
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
            {!isDemo && <label>
              Receipt image
              <Input
                type="file"
                accept="image/*"
                disabled={busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    setReceipt(await upload.uploadFile(file));
                    setError("");
                  } catch {
                    setError("Receipt upload failed. Please try again.");
                  }
                }}
              />
            </label>}
            {receipt && (
              <div>
                <img
                  src={receipt}
                  className="max-h-36"
                  alt="Attached receipt"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setReceipt("")}
                >
                  Remove receipt
                </Button>
              </div>
            )}
          </details>
          {error && (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          )}
          <div className={review ? "sticky -bottom-4 z-10 -mx-4 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-popover px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:px-6" : "flex justify-end gap-2"}>
            {review && <strong className="mr-auto tabular-nums">{formatCurrency(total / 100)}</strong>}
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : expense ? "Save changes" : "Add expense"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
