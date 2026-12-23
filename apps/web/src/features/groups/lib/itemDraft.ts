import {
  allocateItems,
  itemizationSchema,
  type Itemization,
} from "@fettl/shared";

export const blankItem = () => ({
  id: crypto.randomUUID(),
  name: "",
  price: "",
  people: [] as string[],
});

export type ItemDraft = ReturnType<typeof blankItem>;

export function itemDraft(saved?: Itemization | null) {
  return {
    items: saved?.items.map((item) => ({
      ...item,
      id: crypto.randomUUID(),
      price: String(item.price / 100),
    })) ?? [blankItem()],
    tax: saved?.tax ? String(saved.tax / 100) : "",
    tip: saved?.tip ? String(saved.tip / 100) : "",
  };
}

export type BillDraft = ReturnType<typeof itemDraft>;

function parseMoney(value: string) {
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value)) return NaN;
  const [rupees, fraction = ""] = value.split(".");
  return Number(rupees) * 100 + Number(fraction.padEnd(2, "0"));
}

export function reviewItems(draft: BillDraft) {
  const items = draft.items.map(({ name, price, people }) => ({
    name,
    price: parseMoney(price),
    people,
  }));
  const tax = parseMoney(draft.tax || "0");
  const tip = parseMoney(draft.tip || "0");
  const subtotal = items.reduce((sum, row) => sum + (row.price || 0), 0);
  const total = subtotal + (tax || 0) + (tip || 0);
  const parsed = itemizationSchema.safeParse({ items, tax, tip });
  const errors = new Map<string, string>();
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path.join(".");
      const money =
        field.endsWith(".price") || field === "tax" || field === "tip";
      errors.set(
        field,
        money
          ? field.endsWith(".price")
            ? "Enter a positive price with up to two decimal places."
            : "Enter zero or more with up to two decimal places."
          : issue.message,
      );
    }
  }
  return {
    subtotal,
    total,
    errors,
    itemization: parsed.data,
    splits: parsed.success ? allocateItems(parsed.data) : [],
  };
}
