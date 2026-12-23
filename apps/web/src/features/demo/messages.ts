import type { ChatMessage } from "@/features/chat/hooks/useChat";

const threads = new Map<string, ChatMessage[]>();

const prompts: Record<string, [string, string]> = {
  goa: ["Leela", "I sent my share of the villa. Can you confirm it in Balances?"],
  home: ["Ravi", "I covered rent this month. Groceries and Wi-Fi are in the split too."],
  club: ["Nina", "All settled! Same time next Saturday?"],
};

function message(groupId: string, id: string, content: string): ChatMessage {
  return {
    id: crypto.randomUUID(),
    groupId,
    content,
    createdAt: new Date().toISOString(),
    user: { id, name: id === "me" ? "You" : id, avatarUrl: null },
  };
}

export function demoMessages(groupId: string) {
  if (!threads.has(groupId)) {
    const [author, content] = prompts[groupId];
    const first = message(groupId, author, content);
    const minutesAgo = groupId === "goa" ? 4 : groupId === "home" ? 28 : 90;
    first.createdAt = new Date(Date.now() - minutesAgo * 60_000).toISOString();
    threads.set(groupId, [first]);
  }
  return threads.get(groupId)!;
}

export function sendDemoMessage(groupId: string, content: string) {
  const messages = [...demoMessages(groupId), message(groupId, "me", content)];
  threads.set(groupId, messages);
  return messages;
}
