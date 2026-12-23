import { ChatGateway, type AuthSocket } from './chat.gateway';
import type { PrismaService } from '../prisma/prisma.service';

it('limits both chat pages and resumes after the oldest displayed message', async () => {
  const findMany = jest
    .fn()
    .mockResolvedValueOnce(
      Array.from({ length: 21 }, (_, i) => ({ id: String(21 - i) })),
    )
    .mockResolvedValueOnce([{ id: '1' }]);
  const prisma = {
    groupMember: { findFirst: jest.fn().mockResolvedValue({ id: 'me' }) },
    chatMessage: { findMany },
  } as unknown as PrismaService;
  const gateway = new ChatGateway({} as never, prisma, {} as never);
  const emit = jest.fn();
  const socket = {
    data: { user: { id: 'me' } },
    emit,
    join: jest.fn(),
  } as unknown as AuthSocket;
  await gateway.handleJoinGroup(socket, 'trip');
  expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 21 }));
  expect(emit).toHaveBeenCalledWith('chatHistory', {
    groupId: 'trip',
    hasMore: true,
    history: Array.from({ length: 20 }, (_, i) => ({ id: String(i + 2) })),
  });
  await gateway.handleLoadMoreMessages(socket, {
    groupId: 'trip',
    cursor: '2',
  });
  expect(findMany).toHaveBeenLastCalledWith(
    expect.objectContaining({ take: 21, cursor: { id: '2' }, skip: 1 }),
  );
  expect(emit).toHaveBeenLastCalledWith('olderMessages', {
    groupId: 'trip',
    hasMore: false,
    history: [{ id: '1' }],
  });
});
