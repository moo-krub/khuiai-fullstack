'use client';
import { useEffect, useRef, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { loginWithNext } from '@/lib/next-path';
import { RelationshipPanel } from '@/components/chat/relationship-panel';
import { ReportDialog } from '@/components/report-dialog';
import { Send, Loader2, ArrowLeft, Heart, Flag } from 'lucide-react';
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
      if (!res.body) return;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let full = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        const lines = chunk.split('\n').filter(l => l.startsWith('data: '));
        for (const line of lines) {
          const data = line.slice(6);
          if (data === '[DONE]') break;
          try { full += JSON.parse(data).content || ''; setStreamingText(full); } catch {}
        }
      }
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
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4 max-w-3xl mx-auto w-full">
        {messages.length === 0 && character && (
          <div className="text-center py-8">
            <CharacterAvatar character={character} size={64} className="mx-auto mb-3" />
            <p className="text-zinc-300 font-athiti text-lg font-semibold mb-1">{character.name}</p>
            <p className="text-zinc-500 font-athiti text-sm">{character.greeting || `สวัสดีครับ/ค่ะ! ฉันคือ${character.name} ยินดีที่ได้รู้จักนะ ✨`}</p>
          </div>
        )}
        {messages.map(msg => (
          <div key={msg.id} className={`flex ${msg.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
            {msg.role !== 'USER' && character && (
              <CharacterAvatar character={character} size={32} className="mr-2 mt-1" />
            )}
            <div className="group/msg flex items-end gap-1.5">
              <div className={`max-w-xs md:max-w-md lg:max-w-lg rounded-2xl px-4 py-3 ${
                msg.role === 'USER'
                  ? 'bg-gradient-to-br from-purple-600 to-pink-600 text-white rounded-br-sm'
                  : 'bg-zinc-800 text-zinc-100 rounded-bl-sm'
              }`}>
                <p className="text-sm font-athiti leading-relaxed whitespace-pre-wrap">{msg.content}</p>
              </div>
              {msg.role !== 'USER' && (
                <button
                  onClick={() => toggleMessageLike(msg.id)}
                  aria-label={likedIds.has(msg.id) ? 'เลิกถูกใจข้อความนี้' : 'ถูกใจข้อความนี้'}
                  className={`shrink-0 rounded-full p-1.5 transition-all ${
                    likedIds.has(msg.id)
                      ? 'text-pink-400'
                      : 'text-zinc-600 opacity-0 hover:text-pink-400 group-hover/msg:opacity-100'
                  }`}
                >
                  <Heart className={`h-3.5 w-3.5 ${likedIds.has(msg.id) ? 'fill-current' : ''}`} />
                </button>
              )}
            </div>
          </div>
        ))}
        {streaming && streamingText && (
          <div className="flex justify-start">
            {character && <CharacterAvatar character={character} size={32} className="mr-2 mt-1" />}
            <div className="max-w-xs md:max-w-md lg:max-w-lg bg-zinc-800 rounded-2xl rounded-bl-sm px-4 py-3">
              <p className="text-sm font-athiti leading-relaxed whitespace-pre-wrap text-zinc-100">{streamingText}<span className="animate-pulse">▍</span></p>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-zinc-900/80 border-t border-white/10 backdrop-blur-sm px-4 py-4">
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
