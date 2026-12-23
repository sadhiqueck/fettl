import { AxiosError, type AxiosAdapter } from "axios";
import {
  allocatePaise,
  type CreateExpenseInput,
  type SettlementStatus,
} from "@fettl/shared";
import type {
  GroupDetailsData,
  GroupExpense,
  GroupSettlement,
} from "@/features/groups/hooks/useGroups";
import type { AnalyticsData } from "@/features/analytics/hooks/useAnalytics";
import { demoMessages } from "./messages";
import { goaTrip } from "./goa";

const user = { id: "me", name: "You", avatarUrl: null, isOnboarded: true };
type Payment = {
  id: string;
  payerId: string;
  receiverId: string;
  expenseId?: string;
  amount: number;
  status: SettlementStatus;
  note: string | null;
  date: string;
};

type Bill = [string, number, string, CreateExpenseInput["category"], number];

function daysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

// Keep ledger values in paise. Only the group view model uses rupees.
function sampleGroup(
  id: string,
  name: string,
  category: string,
  names: string[],
  bills: Bill[],
  payments: Payment[],
) {
  const members = [
    user,
    ...names.map((name) => ({ id: name, name, avatarUrl: null })),
  ].map((member) => ({ ...member, initial: member.name[0], color: "blue" }));
  const expenses = bills.map<CreateExpenseInput & { id: string }>(
    ([title, rupees, paidById, category, days], index) => {
      const amount = rupees * 100;
      const parts = allocatePaise(
        amount,
        members.map(() => 1),
      );
      return {
        id: id + index,
        title,
        amount,
        category,
        paidById,
        date: daysAgo(days),
        splitMethod: "EQUAL" as const,
        splits: members.map((member, i) => ({
          userId: member.id,
          amount: parts[i],
        })),
      };
    },
  );
  return {
    id,
    name,
    category,
    members,
    expenses,
    payments,
  };
}

function seedGroups() {
  return [
    sampleGroup(
      "goa",
      goaTrip.name,
      "Travel",
      [...goaTrip.friends],
      goaTrip.bills.map(({ title, amount, payer, category, daysAgo }) => [
        title, amount, payer, category, daysAgo,
      ]),
      [
        {
          id: "villa",
          expenseId: "goa2",
          payerId: "Leela",
          receiverId: "me",
          amount: 240000,
          note: "My share of the villa",
          status: "PENDING",
          date: daysAgo(1),
        },
      ],
    ),
    sampleGroup(
      "home",
      "Flat 4B",
      "Home",
      ["Anu", "Ravi"],
      [
        ["Groceries", 1860, "me", "FOOD", 2],
        ["Electricity bill", 2130, "Anu", "UTILITIES", 8],
        ["Monthly rent", 24000, "Ravi", "RENT", 25],
        ["Wi-Fi", 900, "Anu", "UTILITIES", 38],
      ],
      [
        {
          id: "wifi",
          expenseId: "home3",
          payerId: "me",
          receiverId: "Anu",
          amount: 30000,
          note: null,
          status: "CONFIRMED",
          date: daysAgo(37),
        },
      ],
    ),
    sampleGroup(
      "club",
      "Badminton club",
      "Friends",
      ["Dev", "Nina"],
      [
        ["Court booking", 900, "Dev", "ENTERTAINMENT", 32],
        ["Shuttlecocks", 900, "Nina", "SHOPPING", 54],
        ["Team lunch", 900, "me", "FOOD", 65],
      ],
      [],
    ),
  ];
}

type Group = ReturnType<typeof sampleGroup>;
const groups = seedGroups();

function groupView(group: Group): GroupDetailsData {
  const { id, name, members, category, payments } = group;
  const memberName = (id: string) => members.find((m) => m.id === id)!.name;
  const balances = members.map(({ id: memberId, name }) => ({
    memberId,
    name,
    balance: 0,
  }));
  function credit(id: string, amount: number) {
    balances.find((b) => b.memberId === id)!.balance += amount;
  }
  const expenses: GroupExpense[] = group.expenses.map((expense) => {
    credit(expense.paidById, expense.amount);
    return {
      ...expense,
      amount: expense.amount / 100,
      paidBy: memberName(expense.paidById),
      splitCount: expense.splits.length,
      splits: expense.splits.map((split) => {
        const amount = split.amount ?? 0;
        credit(split.userId, -amount);
        return {
          ...split,
          amount: amount / 100,
          name: memberName(split.userId),
          avatarUrl: null,
        };
      }),
    };
  });
  for (const payment of payments) {
    if (payment.status !== "CONFIRMED") continue;
    credit(payment.payerId, payment.amount);
    credit(payment.receiverId, -payment.amount);
  }
  const debts = balances
    .filter((b) => b.balance < 0)
    .sort((a, b) => a.balance - b.balance);
  const credits = balances
    .filter((b) => b.balance > 0)
    .sort((a, b) => b.balance - a.balance);
  const settlements: GroupSettlement[] = [];
  const remaining = new Map(
    balances.map((b) => [b.memberId, Math.abs(b.balance)]),
  );
  for (const from of debts) {
    for (const to of credits) {
      const owed = remaining.get(from.memberId)!;
      const due = remaining.get(to.memberId)!;
      const amount = Math.min(owed, due);
      if (!amount) continue;
      settlements.push({
        from: from.name,
        fromId: from.memberId,
        fromVpa: null,
        to: to.name,
        toId: to.memberId,
        toVpa: null,
        amount: amount / 100,
      });
      remaining.set(from.memberId, owed - amount);
      remaining.set(to.memberId, due - amount);
    }
  }
  const activity: GroupDetailsData["activity"] = [
    ...expenses.map((e) => ({
      id: e.id,
      type: "expense" as const,
      user: e.paidBy,
      action: "added",
      target: e.title,
      timestamp: e.date,
    })),
    ...payments.map((p) => ({
      id: p.id,
      type: "settlement" as const,
      user: memberName(p.payerId),
      action: "reported a payment to",
      target: memberName(p.receiverId) + " · " + p.status.toLowerCase(),
      timestamp: p.date,
    })),
  ].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  return {
    id,
    name,
    category,
    members,
    memberCount: members.length,
    inviteCode: "",
    hasOlderExpenses: false,
    expenses,
    balances: balances.map((b) => ({ ...b, balance: b.balance / 100 })),
    settlements,
    activity,
    totalExpense: group.expenses.reduce((sum, e) => sum + e.amount, 0) / 100,
    userBalance: balances[0].balance / 100,
    lastActivity: activity.at(-1)?.timestamp ?? "",
    pendingPayments: payments
      .filter((p) => p.status === "PENDING")
      .map((p) => ({
        ...p,
        amount: p.amount / 100,
        expenseTitle: expenses.find((e) => e.id === p.expenseId)?.title,
      })),
  };
}

function analytics(): AnalyticsData {
  const categories = new Map<string, { amount: number; count: number }>();
  const months = new Map<string, { amount: number; count: number }>();
  function add(map: typeof categories, key: string, amount: number) {
    const aggregate = map.get(key) ?? { amount: 0, count: 0 };
    aggregate.amount += amount;
    aggregate.count++;
    map.set(key, aggregate);
  }
  const overview = {
    totalSpent: 0,
    totalPaid: 0,
    totalSettled: 0,
    netBalance: 0,
    activeGroups: groups.length,
    totalExpenses: 0,
  };
  const topGroups = groups.map((group) => {
    const { id, name, userBalance } = groupView(group);
    let totalSpent = 0;
    for (const expense of group.expenses) {
      if (expense.paidById === user.id)
        overview.totalPaid += expense.amount / 100;
      const split = expense.splits.find((s) => s.userId === user.id);
      if (!split) continue;
      const amount = (split.amount ?? 0) / 100;
      totalSpent += amount;
      overview.totalExpenses++;
      add(categories, expense.category, amount);
      add(months, expense.date.slice(0, 7), amount);
    }
    for (const p of group.payments) {
      if (p.payerId === user.id && p.status === "CONFIRMED")
        overview.totalSettled += p.amount / 100;
    }
    overview.netBalance += userBalance;
    overview.totalSpent += totalSpent;
    return { id, name, totalSpent, balance: userBalance };
  });
  return {
    overview,
    topGroups: topGroups.sort((a, b) => b.totalSpent - a.totalSpent),
    monthlyTrend: Array.from(months, ([month, data]) => ({
      month,
      ...data,
    })).sort((a, b) => a.month.localeCompare(b.month)),
    categoryBreakdown: Array.from(categories, ([category, data]) => ({
      category,
      ...data,
      percentage: overview.totalSpent
        ? (100 * data.amount) / overview.totalSpent
        : 0,
    })),
  };
}

// This adapter is the entire demo transport. Unsupported actions never fall
// through to the authenticated server, including when a real session exists.
export const demoAdapter: AxiosAdapter = async (config) => {
  const { url, method } = config;
  const respond = (data: unknown) => ({
    data,
    config,
    status: 200,
    statusText: "OK",
    headers: {},
  });
  if (url === "/users/me" && method === "get") return respond(user);
  if (url === "/users/me/analytics") return respond(analytics());
  if (url === "/groups" && method === "get") {
    const overview = groups.map((group) => {
      const view = groupView(group);
      const latest = demoMessages(group.id).at(-1);
      if (latest && latest.createdAt >= view.lastActivity) {
        view.preview = `${latest.user.name}: ${latest.content}`;
        view.lastActivity = latest.createdAt;
      } else {
        view.preview = view.activity.at(-1)?.target;
      }
      return view;
    });
    return respond({ groups: overview.sort((a, b) => b.lastActivity.localeCompare(a.lastActivity)) });
  }
  const [, resource, groupId, section, id, expenseId] = url?.split("/") ?? [];
  if (resource !== "groups")
    throw new Error("This action is unavailable in the demo.");
  const group = groups.find((g) => g.id === groupId);
  if (!group) throw new Error("Sample group not found.");
  if (!section && method === "get") return respond({ group: groupView(group) });
  const body = config.data ? JSON.parse(config.data) : {};
  if (section === "expenses") {
    if (method === "get") return respond(groupView(group));
    if (method === "post") {
      group.expenses.unshift({ ...body, id: crypto.randomUUID() });
      return respond({});
    }
    const expense = group.expenses.find((e) => e.id === id);
    if (expense && (method === "patch" || method === "delete")) {
      if (
        (method === "delete" || body.splits) &&
        group.payments.some(
          (p) => p.expenseId === id && p.status !== "REJECTED",
        )
      ) {
        const message =
          "This expense has a payment. Its split can’t change and it can’t be deleted.";
        throw new AxiosError(message, "ERR_BAD_REQUEST", config, undefined, {
          ...respond({ message }),
          status: 409,
        });
      }
      if (method === "patch") {
        if (body.splitMethod && body.splitMethod !== "ITEMIZED") delete expense.itemization;
        Object.assign(expense, body);
      }
      else group.expenses = group.expenses.filter((e) => e.id !== id);
      return respond({});
    }
  }
  if (section === "settlements") {
    if (method === "get" && id === "expenses") {
      const expense = group.expenses.find((e) => e.id === expenseId);
      const share =
        expense?.splits.find((s) => s.userId === user.id)?.amount ?? 0;
      const payments = group.payments
        .filter((p) => p.expenseId === expenseId)
        .map((p) => ({
          ...p,
          name: group.members.find((m) => m.id === p.payerId)?.name,
        }));
      const paid = payments
        .filter((p) => p.status === "CONFIRMED")
        .reduce((sum, p) => sum + p.amount, 0);
      return respond({
        payments,
        receiverVpa: null,
        availableAmount:
          expense?.paidById === user.id ||
          payments.some((p) => p.status === "PENDING")
            ? 0
            : Math.max(0, share - paid),
      });
    }
    if (method === "post") {
      group.payments.unshift({
        ...body,
        date: daysAgo(0),
        id: crypto.randomUUID(),
        status: "PENDING",
      });
      return respond({});
    }
    const payment = group.payments.find((p) => p.id === id);
    if (
      method === "patch" &&
      payment?.receiverId === user.id &&
      payment.status === "PENDING"
    ) {
      payment.status = body.status;
      return respond({});
    }
  }
  throw new Error("This action is unavailable in the demo.");
};
