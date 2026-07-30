'use client';
import { useEffect, useRef, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { loginWithNext } from '@/lib/next-path';
import { RelationshipPanel } from '@/components/chat/relationship-panel';
import { ReportDialog } from '@/components/report-dialog';
import { RoleplayText } from '@/components/chat/roleplay-text';
import { MessageActions } from '@/components/chat/message-actions';
import { spokenText } from '@/lib/rp-markup';
import { speak, stopSpeaking } from '@/lib/speech';
import { parseShortcuts, parseBannedWords, containsBannedWord, type Shortcut } from '@/lib/preferences';
import { HiddenReply } from '@/components/chat/hidden-reply';
import { notifyChatListChanged } from '@/lib/chat-events';
import { Send, Loader2, ArrowLeft, Flag } from 'lucide-react';
import Link from 'next/link';

interface Message { id: string; role: string; content: string; createdAt: string; }
interface Character { id: string; name: string; personality: string; background: string; greeting?: string | null; avatarUrl?: string | null; }

const EMOJI_LIST = ['🌸', '⚡', '🔮', '🌙', '✨', '💫', '🦋', '🌺', '🐉', '🦊'];

/**
 * Fallback badge for the handful of characters with no picture. Derived from the id
 * so a character keeps the same emoji — an incrementing counter used to hand out
 * whichever emoji came next, so it changed with load order.
 */
function getCharEmoji(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) % 1000003;
  return EMOJI_LIST[hash % EMOJI_LIST.length];
}

/**
 * The character's picture, matching what the discover cards show. This page used to
 * render only the emoji badge and never touched avatarUrl, so every character
 * appeared as an anonymous gradient circle once you opened the chat.
 */
function CharacterAvatar({
  character,
  size,
  className = '',
}: {
  character: Pick<Character, 'id' | 'name' | 'avatarUrl'>;
  size: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size };

  if (character.avatarUrl && !failed) {
    return (
      <img
        src={character.avatarUrl}
        alt={character.name}
        style={box}
        draggable={false}
        onError={() => setFailed(true)}
        className={`rounded-full object-cover bg-zinc-800 shadow-lg flex-shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      style={{ ...box, fontSize: Math.round(size * 0.5) }}
      className={`rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg flex-shrink-0 ${className}`}
    >
      {getCharEmoji(character.id)}
    </div>
  );
}

function ChatContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, token, isLoading: authLoading } = useAuth();
  const [character, setCharacter] = useState<Character | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [reporting, setReporting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // Reader preferences. readingMode enlarges the prose, bannedWords hides a reply behind a
  // tap rather than deleting it, and shortcuts fill the composer.
  const readingMode = Boolean(user?.readingMode);
  const bannedWords = parseBannedWords(user?.bannedWords);
  const shortcuts: Shortcut[] = parseShortcuts(user?.shortcuts);
  const charId = searchParams.get('character');
  // "แชทใหม่" on the detail dialog asks for a fresh room instead of reopening the last one.
  const wantsNewChat = searchParams.get('new') === '1';

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, streamingText]);

  useEffect(() => {
    if (!charId) { router.push('/discover'); return; }
    // The provider restores the token from localStorage in its own effect, so on the
    // first pass token is still null even for a signed-in user. Deciding here before
    // that settles bounced people straight back to the login page.
    if (authLoading) return;
    // Carry where they were headed, so signing in lands on this chat and not the
    // marketing page.
    if (!token) { router.push(loginWithNext()); return; }

    const headers = { Authorization: `Bearer ${token}` };
    Promise.all([
      fetch(`/api/characters/${charId}`, { headers }).then(r => r.json()),
      fetch('/api/conversations', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ characterId: charId, newChat: wantsNewChat }) }).then(r => r.json()),
    ]).then(([charData, convData]) => {
      if (charData.character) setCharacter(charData.character);
      if (convData.conversation) {
        setConversationId(convData.conversation.id);
        // A brand new room did not exist when the sidebar last loaded.
        notifyChatListChanged();
        return fetch(`/api/conversations/${convData.conversation.id}/messages`, { headers });
      }
    }).then(r => r?.json()).then(msgs => {
      if (Array.isArray(msgs)) {
        setMessages(msgs);
        setLikedIds(new Set(msgs.filter((m: any) => m.likedAt).map((m: any) => m.id)));
      }
    }).catch(console.error)
      .finally(() => setLoading(false));
  }, [charId, token, authLoading]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || !conversationId || streaming) return;
    const content = input.trim();
    setInput('');
    const userMsg: Message = { id: Date.now().toString(), role: 'USER', content, createdAt: new Date().toISOString() };
    setMessages(prev => [...prev, userMsg]);
    setStreaming(true);
    setStreamingText('');

    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content }),
      });
      // Same reader as regenerate: stream-aware decoding plus a partial-line buffer, or a
      // Thai character split across two chunks arrives corrupted.
      const full = await consumeStream(res);
      if (full) {
        // Re-read the thread so both messages carry their real database ids; the optimistic
        // ids above are timestamps, and liking a reply needs the id the server assigned.
        const fresh = await fetch(`/api/conversations/${conversationId}/messages`, {
          headers: { Authorization: `Bearer ${token}` },
        }).then(r => (r.ok ? r.json() : null)).catch(() => null);
        if (Array.isArray(fresh)) {
          setMessages(fresh);
          setLikedIds(new Set(fresh.filter((m: any) => m.likedAt).map((m: any) => m.id)));
        } else {
          setMessages(prev => [...prev, { id: Date.now().toString(), role: 'ASSISTANT', content: full, createdAt: new Date().toISOString() }]);
        }
      }
    } catch (err) { console.error(err); }
    finally { setStreaming(false); setStreamingText(''); }
  }

  async function toggleMessageLike(messageId: string) {
    if (!conversationId) return;
    const liked = likedIds.has(messageId);
    // Optimistic, then reconciled: liking is idempotent server-side, so a double tap
    // cannot double count.
    setLikedIds(prev => {
      const next = new Set(prev);
      if (liked) next.delete(messageId); else next.add(messageId);
      return next;
    });
    const res = await fetch(`/api/conversations/${conversationId}/messages/${messageId}/like`, {
      method: liked ? 'DELETE' : 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      setLikedIds(prev => {
        const next = new Set(prev);
        if (liked) next.add(messageId); else next.delete(messageId);
        return next;
      });
    }
  }

  async function reloadMessages() {
    if (!conversationId) return;
    const fresh = await fetch(`/api/conversations/${conversationId}/messages`, {
      headers: { Authorization: `Bearer ${token}` },
    }).then(r => (r.ok ? r.json() : null)).catch(() => null);
    if (Array.isArray(fresh)) {
      setMessages(fresh);
      setLikedIds(new Set(fresh.filter((m: any) => m.likedAt).map((m: any) => m.id)));
    }
  }

  /** Shared by send and regenerate: both read the same SSE wire format. */
  async function consumeStream(res: Response) {
    if (!res.body) return '';
    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let full = '';
    let finished = false;
    while (!finished) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (data === '[DONE]') { finished = true; break; }
        try { full += JSON.parse(data).content || ''; setStreamingText(full); } catch {}
      }
    }
    return full;
  }

  async function regenerate(messageId: string) {
    if (!conversationId || streaming) return;
    stopSpeaking();
    setSpeakingId(null);
    setBusyId(messageId);
    // Drop the old reply from view straight away, so the reader is not looking at the
    // line being replaced while its replacement streams in underneath.
    setMessages(prev => {
      const at = prev.findIndex(m => m.id === messageId);
      return at === -1 ? prev : prev.slice(0, at);
    });
    setStreaming(true);
    setStreamingText('');
    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages/${messageId}/regenerate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { await reloadMessages(); return; }
      await consumeStream(res);
    } catch (err) { console.error(err); }
    finally {
      setStreaming(false);
      setStreamingText('');
      setBusyId(null);
      await reloadMessages();
    }
  }

  async function saveEdit(messageId: string) {
    const content = editDraft.trim();
    if (!conversationId || !content) return;
    setBusyId(messageId);
    const res = await fetch(`/api/conversations/${conversationId}/messages/${messageId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ content }),
    });
    setBusyId(null);
    setEditingId(null);
    if (!res.ok) return;
    // The edit dropped the reply that answered the old wording, so ask for a new one
    // against the edited message itself — posting the text again would store a duplicate.
    await reloadMessages();
    setStreaming(true);
    setStreamingText('');
    try {
      const stream = await fetch(`/api/conversations/${conversationId}/messages/${messageId}/regenerate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (stream.ok) await consumeStream(stream);
    } catch (err) { console.error(err); }
    finally { setStreaming(false); setStreamingText(''); await reloadMessages(); }
  }

  function toggleSpeak(messageId: string, content: string) {
    if (speakingId === messageId) { stopSpeaking(); setSpeakingId(null); return; }
    // spokenText drops the markup and the inner thoughts — a thought is what the prose is
    // withholding, so reading it aloud would give it away.
    const ok = speak(spokenText(content), () => setSpeakingId(null));
    setSpeakingId(ok ? messageId : null);
  }

  if (authLoading || loading) return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
    </div>
  );

  return (
    <div className="flex h-screen bg-zinc-950">
    <div className="flex min-w-0 flex-1 flex-col">
      {/* Header */}
      <div className="bg-zinc-900/80 border-b border-white/10 backdrop-blur-sm px-4 py-3 flex items-center gap-3">
        <Link href="/discover" className="p-2 rounded-full hover:bg-white/5 transition-colors text-zinc-400 hover:text-white">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        {character && (
          <>
            <CharacterAvatar character={character} size={40} />
            <div>
              <h2 className="font-semibold font-athiti text-white">{character.name}</h2>
              <p className="text-xs text-zinc-400 font-athiti truncate max-w-48">{character.personality.slice(0, 50)}</p>
            </div>
          </>
        )}
        {streaming && <div className="ml-auto flex items-center gap-2 text-xs text-purple-400 font-athiti"><div className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />กำลังพิมพ์...</div>}
        {character && (
          <button
            onClick={() => setReporting(true)}
            aria-label="รายงานตัวละคร"
            title="รายงานตัวละคร"
            className={`${streaming ? '' : 'ml-auto '}rounded-full p-2 text-zinc-500 transition-colors hover:bg-white/5 hover:text-white`}
          >
            <Flag className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Messages */}
      <div className={`flex-1 overflow-y-auto px-4 py-6 w-full mx-auto ${readingMode ? 'max-w-2xl space-y-6 text-[15px] leading-loose' : 'max-w-3xl space-y-4'}`}>
        {messages.length === 0 && character && (
          <div className="text-center py-8">
            <CharacterAvatar character={character} size={64} className="mx-auto mb-3" />
            <p className="text-zinc-300 font-athiti text-lg font-semibold mb-1">{character.name}</p>
            <p className="text-zinc-400 font-athiti text-sm">
              {character.greeting
                ? <RoleplayText text={character.greeting} />
                : `สวัสดีครับ/ค่ะ! ฉันคือ${character.name} ยินดีที่ได้รู้จักนะ ✨`}
            </p>
          </div>
        )}
        {messages.map(msg => (
          <div key={msg.id} className={`flex ${msg.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
            {msg.role !== 'USER' && character && (
              <CharacterAvatar character={character} size={32} className="mr-2 mt-1" />
            )}
            <div className="group/msg flex items-end gap-1.5">
              {editingId === msg.id ? (
                <div className="w-full max-w-md rounded-2xl bg-zinc-800 p-3">
                  <textarea
                    value={editDraft}
                    onChange={e => setEditDraft(e.target.value)}
                    rows={3}
                    autoFocus
                    className="w-full resize-none rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 font-athiti text-sm text-white focus:border-purple-500/50 focus:outline-none"
                  />
                  <p className="mt-1 font-athiti text-[11px] text-zinc-500">
                    แก้แล้วคำตอบเดิมจะถูกแทนที่ด้วยคำตอบใหม่
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      onClick={() => setEditingId(null)}
                      className="flex-1 rounded-full border border-white/10 py-1.5 font-athiti text-xs text-zinc-300 hover:bg-white/5"
                    >
                      ยกเลิก
                    </button>
                    <button
                      onClick={() => saveEdit(msg.id)}
                      disabled={!editDraft.trim() || busyId === msg.id}
                      className="flex-1 rounded-full bg-purple-600 py-1.5 font-athiti text-xs font-bold text-white hover:bg-purple-500 disabled:opacity-40"
                    >
                      {busyId === msg.id ? 'กำลังบันทึก...' : 'บันทึกและตอบใหม่'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className={`max-w-xs md:max-w-md lg:max-w-lg rounded-2xl px-4 py-3 ${
                    msg.role === 'USER'
                      ? 'bg-gradient-to-br from-purple-600 to-pink-600 text-white rounded-br-sm'
                      : 'bg-zinc-800 text-zinc-100 rounded-bl-sm'
                  }`}>
                    {msg.role === 'USER' ? (
                      <p className="whitespace-pre-wrap font-athiti text-sm leading-relaxed">{msg.content}</p>
                    ) : containsBannedWord(msg.content, bannedWords) ? (
                      <HiddenReply>
                        <RoleplayText text={msg.content} />
                      </HiddenReply>
                    ) : (
                      <RoleplayText text={msg.content} />
                    )}
                  </div>
                  <MessageActions
                    role={msg.role}
                    content={msg.content}
                    liked={likedIds.has(msg.id)}
                    speaking={speakingId === msg.id}
                    busy={busyId === msg.id}
                    disabled={streaming}
                    onLike={() => toggleMessageLike(msg.id)}
                    onRegenerate={() => regenerate(msg.id)}
                    onEdit={() => { setEditingId(msg.id); setEditDraft(msg.content); }}
                    onSpeak={() => toggleSpeak(msg.id, msg.content)}
                  />
                </>
              )}
            </div>
          </div>
        ))}
        {streaming && streamingText && (
          <div className="flex justify-start">
            {character && <CharacterAvatar character={character} size={32} className="mr-2 mt-1" />}
            <div className="max-w-xs md:max-w-md lg:max-w-lg bg-zinc-800 rounded-2xl rounded-bl-sm px-4 py-3">
              <RoleplayText text={streamingText} streaming />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-zinc-900/80 border-t border-white/10 backdrop-blur-sm px-4 py-4">
        {shortcuts.length > 0 && (
          <div className="mx-auto mb-2 flex max-w-3xl flex-wrap gap-1.5">
            {shortcuts.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setInput(prev => (prev ? `${prev} ${s.text}` : s.text))}
                className="rounded-full border border-white/10 bg-zinc-800 px-3 py-1 font-athiti text-xs text-zinc-300 hover:border-white/25 hover:text-white"
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={sendMessage} className="max-w-3xl mx-auto flex gap-3">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            disabled={streaming}
            placeholder={`พิมพ์ข้อความถึง ${character?.name || 'ตัวละคร'}...`}
            className="flex-1 px-4 py-3 bg-zinc-800 border border-white/10 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30 transition-all font-athiti disabled:opacity-50"
          />
          <button type="submit" disabled={streaming || !input.trim()}
            className="p-3 bg-gradient-to-br from-purple-600 to-pink-600 rounded-xl text-white hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/20">
            {streaming ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </form>
      </div>
    </div>

      {conversationId && token && (
        <RelationshipPanel
          conversationId={conversationId}
          token={token}
          onArchived={() => router.push('/discover')}
        />
      )}

      {reporting && character && (
        <ReportDialog
          targetType="CHARACTER"
          targetId={character.id}
          targetName={character.name}
          onClose={() => setReporting(false)}
        />
      )}
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-950 flex items-center justify-center"><Loader2 className="w-8 h-8 text-purple-400 animate-spin" /></div>}>
      <ChatContent />
    </Suspense>
  );
}
