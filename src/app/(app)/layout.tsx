import { Sidebar } from '@/components/sidebar';
import { AppShellMain } from '@/components/app-shell-main';
import { MobileNav } from '@/components/mobile-nav';

/**
 * Chrome for the signed-in app. It lives in this route group rather than the root
 * layout because the public marketing pages under /[locale] are standalone on the
 * live site — a splash page framed by the app sidebar would not match it.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[100svh] w-screen flex-col desktop:flex-row">
      <Sidebar />
      <AppShellMain>{children}</AppShellMain>
      <MobileNav />
    </div>
  );
}
