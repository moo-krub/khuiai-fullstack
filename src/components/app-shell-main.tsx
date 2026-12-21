'use client';
import { usePathname } from 'next/navigation';
import { Topbar } from '@/components/topbar';

export function AppShellMain({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isChat = pathname === '/chat' || pathname.startsWith('/chat/');

  return (
    <div
      className={`min-h-0 w-full min-w-0 flex-1 overflow-x-hidden bg-background ${
        isChat ? 'overflow-hidden pb-0' : 'overflow-y-auto pb-24 desktop:pb-0'
      }`}
    >
      <Topbar />
      {children}
    </div>
  );
}
