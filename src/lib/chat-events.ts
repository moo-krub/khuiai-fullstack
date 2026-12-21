/**
 * Lightweight browser events so sidebar, chat room, relationship panel, and persona
 * selectors stay in sync without coupling components directly.
 */
export const CHAT_LIST_CHANGED = 'khuiai:chat-list-changed';
export const CONVERSATION_UPDATED = 'khuiai:conversation-updated';
export const PERSONA_CHANGED = 'khuiai:persona-changed';
export const CHAT_ZEN_CHANGED = 'khuiai:chat-zen-changed';
export const ACTIVE_CONVERSATION_CHANGED = 'khuiai:active-conversation-changed';

export function notifyChatListChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CHAT_LIST_CHANGED));
}

export function notifyConversationUpdated(conversationId: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CONVERSATION_UPDATED, { detail: { conversationId } }));
  }
}

export function notifyPersonaChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PERSONA_CHANGED));
}

export function notifyChatZenChanged(zen: boolean): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CHAT_ZEN_CHANGED, { detail: { zen } }));
  }
}

export function notifyActiveConversationChanged(conversationId: string | null): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ACTIVE_CONVERSATION_CHANGED, { detail: { conversationId } }));
  }
}
