import type { PrismaService } from '../prisma/prisma.service';
import { GroupsService } from './groups.service';

it('sorts the inbox by the newest message or activity and requests only one snippet per chat', async () => {
  const earlier = new Date('2026-01-01T00:00:00Z');
  const later = new Date('2026-01-02T00:00:00Z');
  const base = {
    members: [],
    balances: [],
    updatedAt: earlier,
    activities: [],
    chatMessages: [],
  };
  const findMany = jest.fn().mockResolvedValue([
    {
      group: {
        ...base,
        id: 'home',
        activities: [
          { createdAt: earlier, metadata: { expenseTitle: 'Dinner' } },
        ],
      },
    },
    {
      group: {
        ...base,
        id: 'trip',
        chatMessages: [
          { createdAt: later, content: '', user: { id: 'me', name: 'Ravi' } },
        ],
      },
    },
  ]);
  const prisma = {
    groupMember: { findMany },
    expense: { groupBy: jest.fn().mockResolvedValue([]) },
  } as unknown as PrismaService;
  const groups = await new GroupsService(prisma, {} as never).getUserGroups(
    'me',
  );
  expect(groups.map(({ id, preview }) => [id, preview])).toEqual([
    ['trip', 'You: Photo'],
    ['home', 'Dinner'],
  ]);
  expect(findMany.mock.calls).toMatchObject([
    [
      {
        include: {
          group: {
            include: {
              chatMessages: { where: { isDeleted: false }, take: 1 },
            },
          },
        },
      },
    ],
  ]);
});
