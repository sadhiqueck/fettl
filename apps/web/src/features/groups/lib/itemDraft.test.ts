import { expect, it } from "vitest";
import { itemDraft, reviewItems } from "./itemDraft";

const bill = {
  items: [{ name: "Coffee", price: 101, people: ["a", "b"] }],
  tax: 1,
  tip: 2,
};

it("keeps item details and integer paise when editing", () => {
  const review = reviewItems(itemDraft(bill));
  expect(review.itemization).toEqual(bill);
  expect(review.splits.reduce((sum, split) => sum + split.amount, 0)).toBe(104);
});

it.each(["", "0", "-2", "1.009", "1e3", "abc"])(
  "rejects invalid item price %s",
  (price) => {
    const draft = itemDraft(bill);
    draft.items[0].price = price;
    expect(reviewItems(draft).errors.has("items.0.price")).toBe(true);
  },
);

it("does not let a positive tip hide negative tax", () => {
  const review = reviewItems({ ...itemDraft(bill), tax: "-1", tip: "2" });
  expect(review.errors.has("tax")).toBe(true);
  expect(review.splits).toEqual([]);
});
