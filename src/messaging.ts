import type { Role } from "./session";

export function threadsForRole<T extends { as: Role }>(threads: T[], role: Role): T[] {
  return threads.filter((thread) => thread.as === role);
}

export function conversationForRole<T extends { as: Role }>(conversation: T, role: Role): T {
  if (conversation.as !== role) {
    throw new Error(`This conversation belongs to the ${conversation.as === "brand" ? "Brand" : "Artist"} Studio. Switch Studio to continue, or choose another conversation.`);
  }
  return conversation;
}
