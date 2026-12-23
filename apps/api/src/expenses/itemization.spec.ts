import {
  allocateItems,
  createExpenseSchema,
  itemizationSchema,
} from '@fettl/shared';
import { ExpensesService } from './expenses.service';
import type { PrismaService } from '../prisma/prisma.service';

const bill = {
  items: [
    { name: 'Pizza', price: 10001, people: ['a', 'b'] },
    { name: 'Tea', price: 5000, people: ['b'] },
  ],
  tax: 1200,
  tip: 300,
};
const input = createExpenseSchema.parse({
  title: 'Lunch',
  paidById: 'a',
  date: new Date().toISOString(),
  splitMethod: 'ITEMIZED',
  amount: 16501,
  itemization: bill,
  splits: allocateItems(bill),
});

it('preserves every paise and proportions tax and tip to shared items', () => {
  expect(input.splits).toEqual([
    { userId: 'a', amount: 5501 },
    { userId: 'b', amount: 11000 },
  ]);
});

it.each([
  { tax: -1 },
  { tip: -1 },
  { items: [] },
  ...[
    { name: ' ' },
    { price: 0 },
    { price: 1.2 },
    { price: 2147483647 },
    { people: [] },
    { people: ['a', 'a'] },
  ].map((change) => ({ items: [{ ...bill.items[0], ...change }] })),
])('refuses invalid item input %j', (change) => {
  expect(itemizationSchema.safeParse({ ...bill, ...change }).success).toBe(
    false,
  );
});

it('rejects tampered shares, missing items and mismatched totals before writing', async () => {
  const create = jest.fn();
  const tx = { $queryRaw: () => Promise.resolve([{}]), expense: { create } };
  const prisma = {
    $transaction: (work: (db: typeof tx) => unknown) => work(tx),
  };
  const service = new ExpensesService(
    prisma as unknown as PrismaService,
    {} as never,
  );
  for (const change of [
    { amount: 16500 },
    { itemization: undefined },
    {
      splits: [
        { userId: 'a', amount: 5500 },
        { userId: 'b', amount: 11001 },
      ],
    },
    {
      splits: [
        { userId: 'a', amount: 5501 },
        { userId: 'a', amount: 11000 },
      ],
    },
  ]) {
    await expect(
      service.addExpense('a', 'g', { ...input, ...change }),
    ).rejects.toThrow();
  }
  expect(create).not.toHaveBeenCalled();
});
