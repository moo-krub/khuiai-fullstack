'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, MessageCircle, Loader2 } from 'lucide-react';

interface Character {
  id: string;
  name: string;
  personality: string;
  background: string;
  avatarUrl?: string | null;
  chatCount: number;
}

const EMOJIS = ['🌸', '⚡', '🔮', '🌙', '✨', '💫', '🦋', '🌺', '🐉', '🦊', '🌊', '🔥'];
const COLORS = [
  'from-purple-500/20 to-pink-500/20 border-purple-500/30 hover:border-purple-400/50',
  'from-blue-500/20 to-cyan-500/20 border-blue-500/30 hover:border-blue-400/50',
  'from-amber-500/20 to-orange-500/20 border-amber-500/30 hover:border-amber-400/50',
  'from-green-500/20 to-teal-500/20 border-green-500/30 hover:border-green-400/50',
  'from-rose-500/20 to-pink-500/20 border-rose-500/30 hover:border-rose-400/50',
  'from-violet-500/20 to-indigo-500/20 border-violet-500/30 hover:border-violet-400/50',
];

export default function DiscoverPage() {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/characters${search ? `?search=${encodeURIComponent(search)}` : ''}`)
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setCharacters(data); })
      .finally(() => setLoading(false));
  }, [search]);

  return (
    <div className="min-h-screen bg-zinc-950 text-white px-4 py-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold font-athiti text-white mb-2">ค้นพบตัวละคร AI</h1>
          <p className="text-zinc-400 font-athiti">เลือกตัวละครที่ชอบและเริ่มบทสนทนา</p>
        </div>

        {/* Search */}
        <div className="relative mb-8 max-w-lg">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="ค้นหาตัวละคร..."
            className="w-full pl-12 pr-4 py-3 bg-zinc-900 border border-white/10 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30 transition-all font-athiti"
          />
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
          </div>
        ) : characters.length === 0 ? (
          <div className="text-center py-20 text-zinc-500 font-athiti">
            <p className="text-lg">ไม่พบตัวละครที่ค้นหา</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {characters.map((char, i) => (
              <Link key={char.id} href={`/chat?character=${char.id}`}
                className={`p-5 rounded-2xl border bg-gradient-to-b ${COLORS[i % COLORS.length]} transition-all hover:scale-105 cursor-pointer group`}>
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-2xl mb-3 mx-auto shadow-lg group-hover:shadow-purple-500/40 transition-shadow">
                  {EMOJIS[i % EMOJIS.length]}
                </div>
                <h3 className="font-semibold font-athiti text-white text-sm text-center mb-1 truncate">{char.name}</h3>
                <p className="text-zinc-400 text-xs text-center font-athiti line-clamp-2 mb-2">{char.personality.slice(0, 40)}</p>
                <div className="flex items-center justify-center gap-1 text-xs text-zinc-500 font-athiti">
                  <MessageCircle className="w-3 h-3" />
                  {char.chatCount.toLocaleString()}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
