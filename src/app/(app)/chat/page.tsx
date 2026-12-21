'use client';
import { useEffect, useRef, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Send, Loader2, ArrowLeft, Flag, BookOpen, PanelRight, Sparkles, MessageSquare, UserRound,
  SlidersHorizontal, RotateCcw, AlertCircle, X, ImagePlus,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { loginWithNext } from '@/lib/next-path';
import { RelationshipPanel } from '@/components/chat/relationship-panel';
import { ReportDialog } from '@/components/report-dialog';
import { RoleplayText, type RoleplayFontSize } from '@/components/chat/roleplay-text';
import { MessageActions } from '@/components/chat/message-actions';
import { ReplySuggestions } from '@/components/chat/reply-suggestions';
import { PersonaSelector } from '@/components/persona-selector';
import { spokenText } from '@/lib/rp-markup';
import { speak, stopSpeaking } from '@/lib/speech';
import { parseShortcuts, parseBannedWords, containsBannedWord, type Shortcut } from '@/lib/preferences';
import { HiddenReply } from '@/components/chat/hidden-reply';
import {
  PERSONA_CHANGED,
  notifyActiveConversationChanged,
  notifyChatListChanged,
  notifyChatZenChanged,
  notifyConversationUpdated,
} from '@/lib/chat-events';
import { getActivePersona, type StoredPersona } from '@/lib/persona';

interface Message { id: string; role: string; content: string; imageUrl?: string | null; createdAt: string; }
interface Character {
  id: string;
  name: string;
  personality: string;
  background?: string | null;
  greeting?: string | null;
  avatarUrl?: string | null;
  tagline?: string | null;
}

const EMOJI_LIST = ['🌸', '⚡', '🔮', '🌙', '✨', '💫', '🦋', '🌺', '🐉', '🦊'];

const STARTER_PROMPTS = [
  { label: 'ทักทายอย่างเป็นกันเอง', text: '*ยิ้มและเดินเข้าไปทักทาย* "สวัสดีครับ/ค่ะ ยินดีที่ได้เจอกันนะ!"' },
  { label: 'ชวนคุยเรื่องวันนี้', text: '*มองด้วยความสนใจ* "วันนี้เป็นยังไงบ้าง มีอะไรน่าสนุกเล่าให้ฟังไหม?"' },
  { label: 'ทำความรู้จัก', text: '"เล่าเรื่องของเธอให้ฉันฟังหน่อยได้ไหม"' },
];

function getCharEmoji(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) % 1000003;
  return EMOJI_LIST[hash % EMOJI_LIST.length];
}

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
        className={`flex-shrink-0 rounded-full bg-muted object-cover shadow-md ring-1 ring-border/60 ${className}`}
      />
    );
  }

  return (
    <div
      style={{ ...box, fontSize: Math.round(size * 0.45) }}
      className={`flex flex-shrink-0 items-center justify-center rounded-full khui-gradient shadow-md ${className}`}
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
  const [emptyState, setEmptyState] = useState(false);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [reporting, setReporting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [readingModeOverride, setReadingModeOverride] = useState<boolean | null>(null);
  const [desktopPanelOpen, setDesktopPanelOpen] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [activePersona, setActivePersona] = useState<StoredPersona | null>(null);
  const [personaModalOpen, setPersonaModalOpen] = useState(false);
  const [relationToast, setRelationToast] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsCollapsed, setSuggestionsCollapsed] = useState(true);
  const [chatMode, setChatMode] = useState<'glass' | 'focus' | 'zen'>('glass');
  const [bgOpacity, setBgOpacity] = useState(42);
  const [bgSoftBlur, setBgSoftBlur] = useState(false);
  const [chatFontSize, setChatFontSize] = useState<RoleplayFontSize>('md');
  const [atmosphereOpen, setAtmosphereOpen] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState(false);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [attachedPreview, setAttachedPreview] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isGlass = chatMode === 'glass' || chatMode === 'zen';

  // Hydrate atmosphere & declutter preferences safely on client
  useEffect(() => {
    try {
      const m = localStorage.getItem('khuiai:chat-theme-mode');
      if (m === 'glass' || m === 'focus' || m === 'zen') setChatMode(m);
      const op = Number(localStorage.getItem('khuiai:chat-bg-opacity'));
      if (Number.isFinite(op) && op >= 15 && op <= 75) setBgOpacity(op);
      setBgSoftBlur(localStorage.getItem('khuiai:chat-bg-blur') === '1');
      const fs = localStorage.getItem('khuiai:chat-font-size');
      if (fs === 'sm' || fs === 'md' || fs === 'lg') setChatFontSize(fs);
      if (localStorage.getItem('khuiai:chat-panel-open') === '1') setDesktopPanelOpen(true);
      const sc = localStorage.getItem('khuiai:suggest-collapsed');
      if (sc === '0') setSuggestionsCollapsed(false);
    } catch {
      // ignore storage errors
    }
  }, []);

  // Keep Sidebar Zen visibility in sync and restore Sidebar when leaving /chat
  useEffect(() => {
    notifyChatZenChanged(chatMode === 'zen');
    return () => {
      notifyChatZenChanged(false);
    };
  }, [chatMode]);

  function updateChatMode(next: 'glass' | 'focus' | 'zen') {
    setChatMode(next);
    try { localStorage.setItem('khuiai:chat-theme-mode', next); } catch {}
  }

  function updateBgOpacity(next: number) {
    setBgOpacity(next);
    try { localStorage.setItem('khuiai:chat-bg-opacity', String(next)); } catch {}
  }

  function updateChatFontSize(next: RoleplayFontSize) {
    setChatFontSize(next);
    try { localStorage.setItem('khuiai:chat-font-size', next); } catch {}
  }

  function toggleBgSoftBlur() {
    setBgSoftBlur((prev) => {
      const next = !prev;
      try { localStorage.setItem('khuiai:chat-bg-blur', next ? '1' : '0'); } catch {}
      return next;
    });
  }

  function toggleDesktopPanel() {
    setDesktopPanelOpen((prev) => {
      const next = !prev;
      try { localStorage.setItem('khuiai:chat-panel-open', next ? '1' : '0'); } catch {}
      return next;
    });
  }

  function toggleSuggestions() {
    setSuggestionsCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem('khuiai:suggest-collapsed', next ? '1' : '0'); } catch {}
      return next;
    });
  }

  useEffect(() => {
    const sync = () => setActivePersona(getActivePersona());
    sync();
    window.addEventListener(PERSONA_CHANGED, sync);
    return () => window.removeEventListener(PERSONA_CHANGED, sync);
  }, []);

  useEffect(() => {
    if (!relationToast) return;
    const t = setTimeout(() => setRelationToast(null), 2600);
    return () => clearTimeout(t);
  }, [relationToast]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const suggestReqRef = useRef(0);

  async function fetchSuggestions(convId: string | null, charIdFallback?: string | null) {
    if ((!convId && !charIdFallback) || !token) return;
    const reqId = ++suggestReqRef.current;
    setSuggestionsLoading(true);
    try {
      const endpoint = convId
        ? `/api/conversations/${convId}/suggestions`
        : `/api/characters/${charIdFallback}/suggestions`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...(activePersona ? { persona: { name: activePersona.name } } : {}),
        }),
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (reqId === suggestReqRef.current && Array.isArray(data?.suggestions)) {
        setSuggestions(data.suggestions);
      }
    } catch {
      // keep existing suggestions silently
    } finally {
      if (reqId === suggestReqRef.current) setSuggestionsLoading(false);
    }
  }

  useEffect(() => {
    if (loading || (!conversationId && !character?.id)) return;
    setSuggestions([]);
    fetchSuggestions(conversationId, character?.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, character?.id, loading]);

  const readingMode = readingModeOverride ?? Boolean(user?.readingMode);
  const bannedWords = parseBannedWords(user?.bannedWords);
  const shortcuts: Shortcut[] = parseShortcuts(user?.shortcuts);

  const convParam = searchParams.get('conversation');
  const charId = searchParams.get('character');
  const wantsNewChat = searchParams.get('new') === '1';

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!streamingText) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [streamingText]);

  // Auto-grow textarea height smoothly
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  useEffect(() => {
    if (authLoading) return;
    if (!token) {
      router.push(loginWithNext());
      return;
    }

    let alive = true;
    // Reset transient UI state cleanly when switching conversations or characters
    stopSpeaking();
    setSpeakingId(null);
    setEditingId(null);
    setEditDraft('');
    setFallbackNotice(false);
    setAtmosphereOpen(false);
    setAttachedImage(null);
    setAttachedPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setUploadError(null);
    setLightboxUrl(null);
    setInput('');
    setSuggestions([]);
    setLoading(true);
    setEmptyState(false);
    setMessages([]);
    setCharacter(null);
    setConversationId(null);

    const headers = { Authorization: `Bearer ${token}` };

    async function load() {
      try {
        // Case 1: Opening an existing conversation from Sidebar (?conversation=<id>)
        if (convParam) {
          const [convRes, msgsRes] = await Promise.all([
            fetch(`/api/conversations/${convParam}`, { headers }).then((r) => (r.ok ? r.json() : null)),
            fetch(`/api/conversations/${convParam}/messages`, { headers }).then((r) => (r.ok ? r.json() : [])),
          ]);
          if (!alive) return;
          if (!convRes?.conversation) {
            setEmptyState(true);
            notifyActiveConversationChanged(null);
            return;
          }
          const conv = convRes.conversation;
          setConversationId(conv.id);
          notifyActiveConversationChanged(conv.id);
          if (conv.character) {
            setCharacter({
              id: conv.character.id,
              name: conv.character.name,
              tagline: conv.character.tagline,
              avatarUrl: conv.character.avatarUrl,
              personality: conv.character.tagline || '',
            });
            // Hydrate full personality/greeting in the background
            fetch(`/api/characters/${conv.character.id}`, { headers })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (alive && d?.character) setCharacter(d.character);
              })
              .catch(() => {});
          }
          if (Array.isArray(msgsRes)) {
            setMessages(msgsRes);
            setLikedIds(new Set(msgsRes.filter((m: any) => m.likedAt).map((m: any) => m.id)));
          }
          return;
        }

        // Case 2: Opening a character (?character=<id>) — LAZY creation!
        // Never create an empty conversation row in DB or sidebar until the user sends a real message.
        if (charId) {
          const [charData, existingList] = await Promise.all([
            fetch(`/api/characters/${charId}`, { headers }).then((r) => (r.ok ? r.json() : null)),
            wantsNewChat
              ? Promise.resolve([])
              : fetch(`/api/conversations?characterId=${charId}&hasMessages=true`, { headers }).then((r) =>
                  r.ok ? r.json() : [],
                ),
          ]);
          if (!alive) return;
          if (!charData?.character) {
            setEmptyState(true);
            notifyActiveConversationChanged(null);
            return;
          }
          setCharacter(charData.character);

          const existing = Array.isArray(existingList) ? existingList[0] : null;
          if (!wantsNewChat && existing?.id) {
            setConversationId(existing.id);
            notifyActiveConversationChanged(existing.id);
            if (typeof window !== 'undefined') {
              window.history.replaceState(null, '', `/chat?conversation=${existing.id}`);
            }
            const msgs = await fetch(`/api/conversations/${existing.id}/messages`, { headers }).then((r) =>
              r.ok ? r.json() : [],
            );
            if (!alive) return;
            if (Array.isArray(msgs)) {
              setMessages(msgs);
              setLikedIds(new Set(msgs.filter((m: any) => m.likedAt).map((m: any) => m.id)));
            }
          } else {
            // Stay in Draft Mode: no DB record, no sidebar clutter until first message is sent.
            setConversationId(null);
            notifyActiveConversationChanged(null);
          }
          return;
        }

        // Case 3: /chat with no query params -> open latest REAL conversation (with messages) or empty state
        const list = await fetch('/api/conversations?hasMessages=true', { headers }).then((r) => (r.ok ? r.json() : []));
        if (!alive) return;
        if (Array.isArray(list) && list.length > 0) {
          router.replace(`/chat?conversation=${list[0].id}`);
          return;
        }
        notifyActiveConversationChanged(null);
        setEmptyState(true);
      } catch (err) {
        console.error(err);
        if (alive) setEmptyState(true);
      } finally {
        if (alive) setLoading(false);
      }
    }

    load();
    return () => {
      alive = false;
    };
  }, [convParam, charId, wantsNewChat, token, authLoading, router]);

  function insertMarkup(open: string, close: string, placeholder: string) {
    const el = composerRef.current;
    if (!el) {
      setInput((prev) => `${prev}${prev ? ' ' : ''}${open}${placeholder}${close}`);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const selected = input.slice(start, end) || placeholder;
    const next = `${input.slice(0, start)}${open}${selected}${close}${input.slice(end)}`;
    setInput(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + open.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  }

  useEffect(() => {
    if (!lightboxUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxUrl(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxUrl]);

  async function uploadImageFile(file: File) {
    if (!token || uploadingImage) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('รองรับเฉพาะไฟล์รูป JPG, PNG และ WebP เท่านั้น');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('ไฟล์รูปภาพต้องมีขนาดไม่เกิน 5 MB');
      return;
    }
    setUploadError(null);
    setUploadingImage(true);
    const localPreview = URL.createObjectURL(file);
    setAttachedPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return localPreview;
    });
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setUploadError(data.error || 'อัปโหลดรูปภาพไม่สำเร็จ');
        setAttachedPreview((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
        return;
      }
      setAttachedImage(data.url as string);
    } catch {
      setUploadError('เชื่อมต่อเซิร์ฟเวอร์อัปโหลดไม่สำเร็จ');
      setAttachedPreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          uploadImageFile(file);
          return;
        }
      }
    }
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) {
      uploadImageFile(file);
    }
  }

  async function sendText(text: string, explicitImageUrl?: string | null) {
    const content = text.trim();
    const imageToSend = explicitImageUrl !== undefined ? explicitImageUrl : attachedImage;
    if ((!content && !imageToSend) || (!conversationId && !character) || streaming || uploadingImage) return;
    setInput('');
    setAttachedImage(null);
    setAttachedPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setUploadError(null);
    const storedText = content || '(ส่งรูปภาพ)';
    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'USER',
      content: storedText,
      imageUrl: imageToSend || null,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setStreaming(true);
    setStreamingText('');
    setFallbackNotice(false);

    try {
      // Lazy creation: create the DB conversation only when the user actually sends their first message.
      let activeConvId = conversationId;
      let createdJustNow = false;
      if (!activeConvId && character) {
        const convRes = await fetch('/api/conversations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ characterId: character.id, newChat: wantsNewChat }),
        });
        const convData = await convRes.json().catch(() => null);
        if (!convRes.ok || !convData?.conversation?.id) {
          setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
          return;
        }
        activeConvId = convData.conversation.id as string;
        createdJustNow = true;
        setConversationId(activeConvId);
        notifyActiveConversationChanged(activeConvId);
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', `/chat?conversation=${activeConvId}`);
        }
      }
      if (!activeConvId) return;

      const res = await fetch(`/api/conversations/${activeConvId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          content,
          ...(imageToSend ? { imageUrl: imageToSend } : {}),
          ...(activePersona
            ? {
                persona: {
                  name: activePersona.name,
                  pronouns: activePersona.pronouns,
                  traits: activePersona.traits,
                  bio: activePersona.bio,
                },
              }
            : {}),
        }),
      });
      const full = await consumeStream(res);
      if (createdJustNow) {
        notifyChatListChanged();
      }
      if (full) {
        notifyConversationUpdated(activeConvId);
        if (!createdJustNow) notifyChatListChanged();
        const warm = /รัก|ชอบ|คิดถึง|ยิ้ม|กอด|ห่วง|จูบ|น่ารัก|ขอบคุณ|หัวใจ|อ้อน|love|miss|hug|kiss|smile/i.test(content);
        setRelationToast(`❤️ +${warm ? 12 : 6} โรแมนติก • 🔥 +${15 + (content.length > 40 ? 5 : 0)} สนิทสนม`);
        const fresh = await fetch(`/api/conversations/${activeConvId}/messages`, {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        if (Array.isArray(fresh)) {
          setMessages(fresh);
          setLikedIds(new Set(fresh.filter((m: any) => m.likedAt).map((m: any) => m.id)));
        } else {
          setMessages((prev) => [...prev, { id: Date.now().toString(), role: 'ASSISTANT', content: full, createdAt: new Date().toISOString() }]);
        }
        fetchSuggestions(activeConvId, character?.id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setStreaming(false);
      setStreamingText('');
    }
  }

  function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    sendText(input);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      sendText(input);
    }
  }

  async function toggleMessageLike(messageId: string) {
    if (!conversationId) return;
    const liked = likedIds.has(messageId);
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (liked) next.delete(messageId);
      else next.add(messageId);
      return next;
    });
    const res = await fetch(`/api/conversations/${conversationId}/messages/${messageId}/like`, {
      method: liked ? 'DELETE' : 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (liked) next.add(messageId);
        else next.delete(messageId);
        return next;
      });
    }
  }

  async function reloadMessages() {
    if (!conversationId) return;
    const fresh = await fetch(`/api/conversations/${conversationId}/messages`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    if (Array.isArray(fresh)) {
      setMessages(fresh);
      setLikedIds(new Set(fresh.filter((m: any) => m.likedAt).map((m: any) => m.id)));
    }
  }

  async function consumeStream(res: Response) {
    if (!res.body) return '';
    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let full = '';
    let finished = false;
    let rafId: number | null = null;
    const scheduleFlush = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        setStreamingText(full);
      });
    };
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
        try {
          const parsed = JSON.parse(data);
          if (parsed.fallback === true) {
            setFallbackNotice(true);
            continue;
          }
          const piece = parsed.content || '';
          if (piece) {
            full += piece;
            scheduleFlush();
          }
        } catch {}
      }
    }
    if (rafId !== null) cancelAnimationFrame(rafId);
    setStreamingText(full);
    return full;
  }

  async function regenerate(messageId: string) {
    if (!conversationId || streaming) return;
    stopSpeaking();
    setSpeakingId(null);
    setBusyId(messageId);
    setMessages((prev) => {
      const at = prev.findIndex((m) => m.id === messageId);
      return at === -1 ? prev : prev.slice(0, at);
    });
    setStreaming(true);
    setStreamingText('');
    setFallbackNotice(false);
    try {
      const res = await fetch(`/api/conversations/${conversationId}/messages/${messageId}/regenerate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) { await reloadMessages(); return; }
      await consumeStream(res);
    } catch (err) {
      console.error(err);
    } finally {
      setStreaming(false);
      setStreamingText('');
      setBusyId(null);
      await reloadMessages();
      fetchSuggestions(conversationId);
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
    await reloadMessages();
    setStreaming(true);
    setStreamingText('');
    setFallbackNotice(false);
    try {
      const stream = await fetch(`/api/conversations/${conversationId}/messages/${messageId}/regenerate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (stream.ok) await consumeStream(stream);
    } catch (err) {
      console.error(err);
    } finally {
      setStreaming(false);
      setStreamingText('');
      await reloadMessages();
      fetchSuggestions(conversationId);
    }
  }

  function toggleSpeak(messageId: string, content: string) {
    if (speakingId === messageId) { stopSpeaking(); setSpeakingId(null); return; }
    const ok = speak(spokenText(content), () => setSpeakingId(null));
    setSpeakingId(ok ? messageId : null);
  }

  if (authLoading || loading) {
    return (
      <div className="flex h-[calc(100svh-4rem)] items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-[#F2572B]" />
      </div>
    );
  }

  if (emptyState) {
    return (
      <div className="flex h-[calc(100svh-4rem)] flex-col items-center justify-center bg-background px-4 text-center khui-ambient">
        <span className="flex h-16 w-16 items-center justify-center rounded-3xl khui-gradient text-white shadow-xl shadow-[#F2572B]/25">
          <MessageSquare className="h-7 w-7" />
        </span>
        <h2 className="mt-5 font-athiti text-2xl font-bold text-foreground">ยังไม่มีบทสนทนาที่เลือก</h2>
        <p className="mt-2 max-w-sm font-athiti text-sm text-muted-foreground">
          เลือกตัวละครที่ถูกใจจากหน้าสำรวจเพื่อเริ่มเล่นบทบาทสมมติได้เลย
        </p>
        <Link
          href="/discover"
          className="mt-6 inline-flex items-center gap-2 rounded-full khui-gradient px-7 py-2.5 font-athiti text-sm font-bold text-white shadow-lg shadow-[#F2572B]/25 transition-transform hover:scale-[1.03]"
        >
          <Sparkles className="h-4 w-4" />
          ไปหน้าสำรวจตัวละคร
        </Link>
      </div>
    );
  }

  return (
    <div className="relative flex h-[calc(100svh-4rem)] overflow-hidden bg-background text-foreground">
      {/* Immersive Transparent Character Wallpaper */}
      {character?.avatarUrl && chatMode !== 'focus' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={character.avatarUrl}
            alt=""
            aria-hidden="true"
            style={{ opacity: bgOpacity / 100 }}
            className={`h-full w-full object-cover object-top transition-[opacity,filter] duration-300 ${
              bgSoftBlur ? 'scale-105 blur-xl' : 'scale-[1.01]'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/55 via-background/35 to-background/85 dark:from-black/55 dark:via-black/30 dark:to-black/82" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/45 via-transparent to-background/45 dark:from-black/45 dark:via-transparent dark:to-black/45" />
        </div>
      )}

      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Chat Header */}
        <header
          className={`relative z-50 flex h-14 shrink-0 items-center gap-2.5 border-b px-3 backdrop-blur-xl transition-colors md:px-4 ${
            isGlass ? 'border-white/10 bg-background/45 dark:bg-black/35' : 'border-border/60 bg-card/85'
          }`}
        >
          <Link
            href="/discover"
            aria-label="กลับไปหน้าสำรวจ"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          {character && (
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative shrink-0">
                <CharacterAvatar character={character} size={36} />
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-emerald-500" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-athiti text-sm font-bold text-foreground md:text-base leading-tight">
                  {character.name}
                </h2>
                <p className="truncate font-athiti text-[11px] text-muted-foreground leading-tight">
                  {streaming ? (
                    <span className="inline-flex items-center gap-1 text-[#F2572B]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#F2572B] animate-pulse" />
                      กำลังตอบกลับ...
                    </span>
                  ) : (
                    character.tagline || character.personality.slice(0, 50)
                  )}
                </p>
              </div>
            </div>
          )}

          <div className="ml-auto flex shrink-0 items-center gap-1">
            {/* Atmosphere & Transparent Wallpaper Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setAtmosphereOpen((v) => !v)}
                aria-label="บรรยากาศและพื้นหลังโปร่งใส"
                aria-expanded={atmosphereOpen}
                title="บรรยากาศ & พื้นหลังโปร่งใส"
                className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                  atmosphereOpen
                    ? 'bg-[#F2572B]/20 text-[#F2572B]'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>

              {atmosphereOpen && (
                <div
                  className="fixed right-4 top-28 z-[100] w-64 rounded-2xl border border-white/15 bg-card/95 p-3.5 shadow-2xl backdrop-blur-2xl animate-fade-in md:absolute md:right-0 md:top-11"
                  role="dialog"
                  aria-label="ปรับบรรยากาศห้องแชท"
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="font-athiti text-xs font-bold text-foreground">บรรยากาศห้องแชท</span>
                    <button
                      type="button"
                      onClick={() => setAtmosphereOpen(false)}
                      aria-label="ปิด"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
                    {([
                      { key: 'glass', label: 'โปร่งใส' },
                      { key: 'focus', label: 'โฟกัส' },
                      { key: 'zen', label: 'นิยาย' },
                    ] as const).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => updateChatMode(opt.key)}
                        className={`rounded-lg py-1.5 font-athiti text-[11px] font-bold transition-all ${
                          chatMode === opt.key
                            ? 'khui-gradient text-white shadow-sm'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {chatMode !== 'focus' && (
                    <div className="mt-3 space-y-2.5">
                      <div>
                        <div className="mb-1 flex items-center justify-between font-athiti text-[11px]">
                          <span className="text-muted-foreground">ความชัดพื้นหลัง</span>
                          <span className="font-barlow font-bold text-foreground">{bgOpacity}%</span>
                        </div>
                        <input
                          type="range"
                          min={15}
                          max={75}
                          step={1}
                          value={bgOpacity}
                          onChange={(e) => updateBgOpacity(Number(e.target.value))}
                          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-muted accent-[#F2572B]"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={toggleBgSoftBlur}
                        className="flex w-full items-center justify-between rounded-xl border border-border/60 bg-muted/35 px-3 py-2 font-athiti text-[11px] font-semibold text-foreground transition-colors hover:border-[#F2572B]/40"
                      >
                        <span>เบลอนุ่มพื้นหลัง</span>
                        <span
                          className={`flex h-4 w-7 items-center rounded-full px-0.5 transition-colors ${
                            bgSoftBlur ? 'justify-end bg-[#F2572B]' : 'justify-start bg-muted-foreground/40'
                          }`}
                        >
                          <span className="h-3 w-3 rounded-full bg-white shadow-sm" />
                        </span>
                      </button>
                    </div>
                  )}

                  <div className="mt-3">
                    <span className="mb-1.5 block font-thai text-[11px] font-medium text-muted-foreground">
                      ขนาดตัวอักษรอ่านนิยาย
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl border border-border/60 bg-muted/40 p-1">
                      {([
                        { key: 'sm', label: 'เล็ก' },
                        { key: 'md', label: 'กลาง' },
                        { key: 'lg', label: 'ใหญ่' },
                      ] as const).map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => updateChatFontSize(opt.key)}
                          className={`rounded-lg py-1 font-thai text-[11px] font-semibold transition-all ${
                            chatFontSize === opt.key
                              ? 'khui-gradient text-white shadow-sm'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <p className="mt-2.5 font-athiti text-[10px] leading-relaxed text-muted-foreground">
                    โหมด <strong className="text-foreground">นิยาย</strong> จะซ่อนแถบเมนูซ้ายเพื่อเพิ่มพื้นที่อ่านเต็มตา
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setReadingModeOverride(!readingMode)}
              aria-label="สลับโหมดการอ่าน"
              aria-pressed={readingMode}
              title={readingMode ? 'ปิดโหมดการอ่าน' : 'เปิดโหมดการอ่าน (ตัวอักษรสบายตา)'}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                readingMode
                  ? 'bg-[#F2572B]/15 text-[#F2572B]'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              <BookOpen className="h-4 w-4" />
            </button>

            {character && (
              <button
                type="button"
                onClick={() => setReporting(true)}
                aria-label="รายงานตัวละคร"
                title="รายงานตัวละคร"
                className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Flag className="h-4 w-4" />
              </button>
            )}

            {conversationId && (
              <>
                <button
                  type="button"
                  onClick={toggleDesktopPanel}
                  aria-label="แสดงหรือซ่อนข้อมูลความสัมพันธ์"
                  title="ข้อมูลความสัมพันธ์และโมเดล"
                  className={`hidden h-9 w-9 items-center justify-center rounded-full transition-colors desktop:flex ${
                    desktopPanelOpen
                      ? 'bg-[#F2572B]/15 text-[#F2572B]'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  <PanelRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePanelOpen(true)}
                  aria-label="เปิดข้อมูลความสัมพันธ์"
                  title="ข้อมูลความสัมพันธ์และโมเดล"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground desktop:hidden"
                >
                  <PanelRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </header>

        {/* Messages Feed */}
        <div
          className={`mx-auto w-full flex-1 overflow-y-auto px-4 py-6 no-scrollbar ${
            readingMode ? 'max-w-2xl space-y-6 text-[15px] leading-loose' : 'max-w-3xl space-y-4'
          }`}
        >
          {messages.length === 0 && character && (
            <div className="mx-auto max-w-lg py-6 text-center animate-slide-up">
              <div className="rounded-3xl khui-glass p-6 shadow-xl">
                <CharacterAvatar character={character} size={76} className="mx-auto mb-3 ring-2 ring-[#F2572B]/30" />
                <p className="font-athiti text-xl font-bold text-foreground">{character.name}</p>
                {character.tagline && (
                  <p className="mt-0.5 font-athiti text-xs text-muted-foreground">{character.tagline}</p>
                )}
                <div className="mt-4 rounded-2xl bg-muted/45 p-4 text-left">
                  <RoleplayText
                    text={
                      character.greeting ||
                      `สวัสดีครับ/ค่ะ! ฉันคือ${character.name} ยินดีที่ได้รู้จักนะ ✨`
                    }
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {STARTER_PROMPTS.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    onClick={() => sendText(sp.text)}
                    disabled={streaming}
                    className="rounded-full border border-border/80 bg-card/80 px-3.5 py-1.5 font-athiti text-xs font-medium text-foreground shadow-sm backdrop-blur-md transition-all hover:border-[#F2572B]/50 hover:bg-[#F2572B]/10 hover:text-[#F2572B] disabled:opacity-40"
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => (
            <div key={msg.id} className={`flex animate-fade-in ${msg.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
              {msg.role !== 'USER' && character && (
                <CharacterAvatar character={character} size={32} className="mr-2.5 mt-1" />
              )}
              <div className="group/msg flex max-w-[85%] items-end gap-1.5 md:max-w-[78%]">
                {editingId === msg.id ? (
                  <div className="w-full min-w-[260px] max-w-md rounded-2xl border border-border bg-card p-3 shadow-lg">
                    <textarea
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      rows={3}
                      autoFocus
                      className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 font-athiti text-sm text-foreground focus:border-[#F2572B]/50 focus:outline-none"
                    />
                    <p className="mt-1 font-athiti text-[11px] text-muted-foreground">
                      แก้แล้วคำตอบเดิมจะถูกแทนที่ด้วยคำตอบใหม่
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="flex-1 rounded-full border border-border py-1.5 font-athiti text-xs font-semibold text-foreground hover:bg-accent"
                      >
                        ยกเลิก
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(msg.id)}
                        disabled={!editDraft.trim() || busyId === msg.id}
                        className="flex-1 rounded-full khui-gradient py-1.5 font-athiti text-xs font-bold text-white disabled:opacity-40"
                      >
                        {busyId === msg.id ? 'กำลังบันทึก...' : 'บันทึกและตอบใหม่'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className={`rounded-2xl px-4 py-3.5 shadow-sm ${
                        msg.role === 'USER'
                          ? 'rounded-br-sm khui-gradient text-white shadow-[#F2572B]/20'
                          : isGlass
                            ? 'rounded-bl-sm border border-white/15 bg-background/82 text-foreground shadow-xl shadow-black/25 backdrop-blur-md dark:bg-zinc-950/78'
                            : 'rounded-bl-sm border border-border/70 bg-card text-foreground'
                      }`}
                    >
                      {msg.role === 'USER' ? (
                        <div className="space-y-2">
                          {msg.imageUrl && (
                            <button
                              type="button"
                              onClick={() => setLightboxUrl(msg.imageUrl!)}
                              className="block overflow-hidden rounded-xl ring-1 ring-white/25 transition-transform hover:scale-[1.01]"
                              title="คลิกเพื่อดูรูปขนาดเต็ม"
                            >
                              <img
                                src={msg.imageUrl}
                                alt="รูปภาพที่ส่ง"
                                className="max-h-64 max-w-full cursor-zoom-in rounded-xl object-cover"
                              />
                            </button>
                          )}
                          {!(msg.imageUrl && msg.content === '(ส่งรูปภาพ)') && (
                            <p className="whitespace-pre-wrap font-thai text-[15.5px] leading-[1.75]">{msg.content}</p>
                          )}
                        </div>
                      ) : containsBannedWord(msg.content, bannedWords) ? (
                        <HiddenReply>
                          <RoleplayText text={msg.content} size={readingMode ? 'lg' : chatFontSize} />
                        </HiddenReply>
                      ) : (
                        <RoleplayText text={msg.content} size={readingMode ? 'lg' : chatFontSize} />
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
            <div className="flex justify-start animate-fade-in">
              {character && <CharacterAvatar character={character} size={32} className="mr-2.5 mt-1" />}
              <div
                className={`max-w-[85%] rounded-2xl rounded-bl-sm border px-4 py-3.5 shadow-xl md:max-w-[78%] ${
                  isGlass
                    ? 'border-white/15 bg-background/82 backdrop-blur-md dark:bg-zinc-950/78'
                    : 'border-border/70 bg-card'
                }`}
              >
                <RoleplayText text={streamingText} streaming size={readingMode ? 'lg' : chatFontSize} />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* 2027 Translucent Glass Roleplay Composer */}
        <div
          className={`relative shrink-0 border-t px-3 py-2.5 backdrop-blur-xl transition-colors md:px-4 ${
            isGlass ? 'border-white/10 bg-background/40 dark:bg-black/38' : 'border-border/60 bg-card/85'
          }`}
        >
          {relationToast && (
            <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-rose-500/30 bg-card/95 px-3.5 py-1 font-athiti text-[11px] font-bold text-foreground shadow-lg backdrop-blur-xl animate-slide-up">
              {relationToast}
            </div>
          )}
          <div className="mx-auto max-w-3xl">
            {/* Fallback Retry Banner when upstream AI temporarily returned fallback */}
            {fallbackNotice && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/12 px-3 py-2 font-athiti text-xs text-amber-200 backdrop-blur-md animate-fade-in">
                <span className="flex min-w-0 items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span className="truncate">AI ตอบกลับชั่วคราวไม่ทัน ระบบจึงใช้คำตอบสำรองให้ก่อน</span>
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  {messages.length > 0 && messages[messages.length - 1].role !== 'USER' && (
                    <button
                      type="button"
                      onClick={() => {
                        setFallbackNotice(false);
                        regenerate(messages[messages.length - 1].id);
                      }}
                      disabled={streaming}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-500/25 px-2.5 py-1 text-[11px] font-bold text-amber-100 transition-colors hover:bg-amber-500/40 disabled:opacity-40"
                    >
                      <RotateCcw className="h-3 w-3" />
                      ลองให้ AI ตอบใหม่
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFallbackNotice(false)}
                    aria-label="ปิดการแจ้งเตือน"
                    className="flex h-6 w-6 items-center justify-center rounded-full text-amber-200/70 hover:bg-amber-500/20 hover:text-amber-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Contextual AI Reply Suggestions (shown when expanded) */}
            {(conversationId || character) && (
              <ReplySuggestions
                suggestions={suggestions}
                loading={suggestionsLoading}
                disabled={streaming}
                collapsed={suggestionsCollapsed}
                glassMode={isGlass}
                onToggleCollapse={toggleSuggestions}
                onRefresh={() => fetchSuggestions(conversationId, character?.id)}
                onEdit={(text) => {
                  setInput(text);
                  requestAnimationFrame(() => {
                    composerRef.current?.focus();
                  });
                }}
                onSend={(text) => sendText(text)}
              />
            )}

            {/* Single-row sleek toolbar: Suggestions toggle + Persona + Minimal RP markup */}
            <div className="mb-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(conversationId || character) && (
                <button
                  type="button"
                  onClick={toggleSuggestions}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-athiti text-[11px] font-bold transition-all ${
                    !suggestionsCollapsed
                      ? 'border-[#F2572B]/55 bg-[#F2572B]/20 text-[#FAAF40]'
                      : isGlass
                        ? 'border-white/15 bg-black/35 text-white/90 hover:border-[#F2572B]/50 hover:bg-black/50'
                        : 'border-border/70 bg-muted/50 text-foreground hover:border-[#F2572B]/40'
                  }`}
                  title="เปิดหรือพับคำตอบแนะนำจาก AI"
                >
                  <Sparkles className="h-3 w-3 text-[#FAAF40]" />
                  <span>
                    แนะนำคำตอบ
                    {suggestionsLoading ? '...' : suggestions.length > 0 ? ` (${suggestions.length})` : ''}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPersonaModalOpen(true)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-athiti text-[11px] font-bold transition-colors ${
                  activePersona
                    ? 'border-[#F2572B]/45 bg-[#F2572B]/15 text-[#FAAF40]'
                    : isGlass
                      ? 'border-white/15 bg-black/30 text-white/80 hover:border-white/30 hover:text-white'
                      : 'border-border/70 bg-muted/50 text-muted-foreground hover:border-[#F2572B]/40 hover:text-foreground'
                }`}
                title="เปลี่ยนตัวตนสวมบทบาทของคุณ"
              >
                <UserRound className="h-3 w-3" />
                <span>{activePersona ? `${activePersona.emoji} ${activePersona.name}` : 'ตัวตน'}</span>
              </button>
              <button
                type="button"
                onClick={() => insertMarkup('*', '*', 'การกระทำ')}
                title="แทรกบทบรรยายการกระทำ *...*"
                className={`shrink-0 rounded-full border px-2.5 py-1 font-athiti text-[11px] font-medium transition-colors ${
                  isGlass
                    ? 'border-white/12 bg-black/25 text-white/75 hover:border-white/30 hover:text-white'
                    : 'border-border/70 bg-muted/50 text-muted-foreground hover:border-[#F2572B]/40 hover:text-foreground'
                }`}
              >
                *กระทำ*
              </button>
              <button
                type="button"
                onClick={() => insertMarkup('"', '"', 'คำพูด')}
                title='แทรกคำพูด "..."'
                className={`shrink-0 rounded-full border px-2.5 py-1 font-athiti text-[11px] font-medium transition-colors ${
                  isGlass
                    ? 'border-white/12 bg-black/25 text-white/75 hover:border-white/30 hover:text-white'
                    : 'border-border/70 bg-muted/50 text-muted-foreground hover:border-[#F2572B]/40 hover:text-foreground'
                }`}
              >
                &ldquo;พูด&rdquo;
              </button>
              <button
                type="button"
                onClick={() => insertMarkup('[💭 ', ']', 'ความคิดในใจ')}
                title="แทรกความคิดในใจ [💭 ...]"
                className={`shrink-0 rounded-full border px-2.5 py-1 font-athiti text-[11px] font-medium transition-colors ${
                  isGlass
                    ? 'border-white/12 bg-black/25 text-white/75 hover:border-white/30 hover:text-white'
                    : 'border-border/70 bg-muted/50 text-muted-foreground hover:border-[#F2572B]/40 hover:text-foreground'
                }`}
              >
                💭 คิด
              </button>
              {shortcuts.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setInput((prev) => (prev ? `${prev} ${s.text}` : s.text))}
                  className="shrink-0 rounded-full border border-[#F2572B]/30 bg-[#F2572B]/15 px-2.5 py-1 font-athiti text-[11px] font-medium text-[#FAAF40] transition-colors hover:bg-[#F2572B]/25"
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Attached Image Preview / Upload Error */}
            {uploadError && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/15 px-3 py-1.5 font-athiti text-xs text-destructive animate-fade-in">
                <span>{uploadError}</span>
                <button
                  type="button"
                  onClick={() => setUploadError(null)}
                  aria-label="ปิดข้อผิดพลาด"
                  className="rounded-full p-0.5 hover:bg-destructive/20"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {(attachedImage || attachedPreview || uploadingImage) && (
              <div className="mb-2 flex items-center gap-3 rounded-xl border border-white/15 bg-black/35 p-2 backdrop-blur-md animate-fade-in">
                {uploadingImage && !attachedPreview ? (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5">
                    <Loader2 className="h-5 w-5 animate-spin text-[#FAAF40]" />
                  </div>
                ) : (attachedPreview || attachedImage) ? (
                  <div className="relative shrink-0">
                    <img
                      src={attachedPreview || attachedImage || ''}
                      alt="พรีวิวรูปที่แนบ"
                      className="h-14 w-14 rounded-lg object-cover ring-1 ring-white/25"
                    />
                    {uploadingImage && (
                      <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/45">
                        <Loader2 className="h-4 w-4 animate-spin text-[#FAAF40]" />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAttachedImage(null);
                        setAttachedPreview((prev) => {
                          if (prev) URL.revokeObjectURL(prev);
                          return null;
                        });
                      }}
                      aria-label="ลบรูปที่แนบ"
                      title="ลบรูปภาพ"
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white ring-1 ring-white/30 hover:bg-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}
                <div className="min-w-0">
                  <p className="font-athiti text-xs font-bold text-foreground dark:text-white">
                    {uploadingImage ? 'กำลังอัปโหลดรูปภาพ...' : 'แนบรูปภาพเรียบร้อยแล้ว'}
                  </p>
                  <p className="font-athiti text-[11px] text-muted-foreground dark:text-white/70">
                    AI จะมองเห็นรายละเอียดในรูปนี้เมื่อคุณกดส่ง (วางรูปด้วย Ctrl+V ได้เลย)
                  </p>
                </div>
              </div>
            )}

            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!isDraggingFile) setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={handleDrop}
            >
              <form
                onSubmit={sendMessage}
                className={`flex items-end gap-2 rounded-2xl border p-1.5 shadow-sm transition-all focus-within:border-[#F2572B]/60 focus-within:ring-2 focus-within:ring-[#F2572B]/20 ${
                  isDraggingFile
                    ? 'border-[#FAAF40] ring-2 ring-[#FAAF40]/40'
                    : isGlass
                      ? 'border-white/15 bg-background/55 backdrop-blur-md dark:bg-black/48'
                      : 'border-border/80 bg-background/85'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadImageFile(file);
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={streaming || uploadingImage}
                  aria-label="แนบรูปภาพ"
                  title="อัปโหลดรูปภาพให้ AI ดู (หรือกด Ctrl+V วางรูปที่คัดลอกได้เลย)"
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors disabled:opacity-40 ${
                    attachedImage
                      ? 'bg-[#F2572B]/20 text-[#FAAF40]'
                      : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground dark:text-white/75 dark:hover:bg-white/10 dark:hover:text-white'
                  }`}
                >
                  {uploadingImage ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                </button>
                <textarea
                  ref={composerRef}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onPaste={handlePaste}
                  disabled={streaming}
                  placeholder={`พิมพ์ข้อความหรือวางรูป (Ctrl+V) ถึง ${character?.name || 'ตัวละคร'}...`}
                  className="max-h-36 min-h-[38px] flex-1 resize-none bg-transparent px-2 py-2 font-thai text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={streaming || uploadingImage || (!input.trim() && !attachedImage)}
                  aria-label="ส่งข้อความ"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl khui-gradient text-white shadow-md shadow-[#F2572B]/25 transition-all hover:opacity-95 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {conversationId && token && (
        <RelationshipPanel
          conversationId={conversationId}
          token={token}
          desktopOpen={desktopPanelOpen}
          mobileOpen={mobilePanelOpen}
          onCloseMobile={() => setMobilePanelOpen(false)}
          onArchived={() => {
            notifyChatListChanged();
            router.push('/discover');
          }}
          onDeleted={() => {
            notifyChatListChanged();
            router.replace('/chat');
          }}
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

      {personaModalOpen && (
        <PersonaSelector mode="modal" onClose={() => setPersonaModalOpen(false)} />
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md animate-fade-in"
          onClick={() => setLightboxUrl(null)}
          role="dialog"
          aria-modal="true"
          aria-label="ดูรูปภาพขนาดเต็ม"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="ปิดรูปภาพ"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="รูปภาพขนาดเต็ม"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100svh-4rem)] items-center justify-center bg-background">
          <Loader2 className="h-8 w-8 animate-spin text-[#F2572B]" />
        </div>
      }
    >
      <ChatContent />
    </Suspense>
  );
}
