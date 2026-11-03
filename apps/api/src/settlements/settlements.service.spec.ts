import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { SettlementsService } from './settlements.service';

const expense = {
  title: 'Testing',
  paidById: 'user-3',
  paidBy: { vpa: null },
  splits: [{ amount: 181800 }],
  settlements: [],
};

function setup() {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'group-1' }]),
    expense: { findFirst: jest.fn().mockResolvedValue(expense) },
    groupMember: {
      findUnique: jest.fn().mockResolvedValue({ isActive: true }),
      count: jest.fn().mockResolvedValue(2),
    },
    groupMemberBalance: {
      findMany: jest.fn().mockResolvedValue([
        { userId: 'user-1', balance: 0 },
        { userId: 'user-3', balance: 181800 },
      ]),
    },
    settlement: {
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'payment-1' }),
    },
    activityLog: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    $transaction: jest.fn((work: (client: typeof tx) => Promise<unknown>) =>
      work(tx),
    ),
  } as unknown as PrismaService;
  return { service: new SettlementsService(prisma), tx };
}

describe('expense payments with offsetting group balances', () => {
  it('allows a member to pay their own unpaid expense share', async () => {
    const { service, tx } = setup();
    const details = await service.expensePayments(
      'user-1',
      'group-1',
      'expense-1',
    );
    expect(details.availableAmount).toBe(181800);

    await service.createSettlement('user-1', 'group-1', {
      payerId: 'user-1',
      receiverId: 'user-3',
      amount: 181800,
      expenseId: 'expense-1',
      reportId: 'fa22b65a-d164-4618-8142-79ff204eb87a',
    });
    expect(tx.settlement.create).toHaveBeenCalledWith({
      data: {
        payerId: 'user-1',
        receiverId: 'user-3',
        amount: 181800,
        expenseId: 'expense-1',
        reportId: 'fa22b65a-d164-4618-8142-79ff204eb87a',
        groupId: 'group-1',
        status: 'PENDING',
      },
    });
    expect(tx.groupMemberBalance.findMany).not.toHaveBeenCalled();
  });

  it('still limits a general settlement by the net group balance', async () => {
    const { service, tx } = setup();
    await expect(
      service.createSettlement('user-1', 'group-1', {
        payerId: 'user-1',
        receiverId: 'user-3',
        amount: 181800,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.groupMemberBalance.findMany).toHaveBeenCalled();
    expect(tx.settlement.create).not.toHaveBeenCalled();
  });
});
