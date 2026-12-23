import { z } from "zod";
import { allocatePaise } from "./allocation";

const paise = z.number().int().nonnegative().max(2147483647);
export const itemizationSchema = z.object({
  items: z.array(z.object({
    name: z.string().trim().min(1, "Enter an item name.").max(100),
    price: paise.positive("Enter a price greater than zero."),
    people: z.array(z.string().min(1)).min(1, "Choose who shared this item.")
      .refine((ids) => new Set(ids).size === ids.length, "Choose each person only once."),
  })).min(1),
  tax: paise,
  tip: paise,
}).refine(({ items, tax, tip }) =>
  items.reduce((sum, item) => sum + item.price, tax + tip) <= 2147483647,
  "The bill exceeds ₹2,14,74,836.47.",
);

export type Itemization = z.infer<typeof itemizationSchema>;

// Inputs and outputs are in paise. Split each line equally, then apportion
// tax and tip by each person's subtotal, keeping all rounding remainders.
export function allocateItems({ items, tax, tip }: Itemization) {
  const amounts = new Map<string, number>();
  for (const { price, people } of items) {
    const parts = allocatePaise(price, people.map(() => 1));
    people.forEach((id, index) => amounts.set(id, (amounts.get(id) ?? 0) + parts[index]));
  }
  const extras = allocatePaise(tax + tip, [...amounts.values()]);
  return [...amounts].map(([userId, part], index) => ({
    userId,
    amount: part + extras[index],
  }));
}
