import { Sidebar } from '@/components/sidebar';
import { Topbar } from '@/components/topbar';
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
      {/* The topbar scrolls inside the same container as the page so that
          sticky offsets in page content resolve against it. */}
      <div className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-background pb-24 desktop:pb-0">
        <Topbar />
        {children}
      </div>
      <MobileNav />
    </div>
  );
}
