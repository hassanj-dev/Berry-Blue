import { Suspense, type ReactNode } from "react";
import { AdsHost } from "@/components/ads/AdsHost";
import { BackToTop } from "@/components/layout/BackToTop";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";

// Header on top across the whole width. Under it: the sidebar rail (desktop) and the page.
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <div className="flex flex-1">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-x-clip pb-[env(safe-area-inset-bottom)] lg:pb-0">
          <div className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-8 md:py-8">
            {children}
          </div>
          <Footer />
        </div>
      </div>
      <Suspense fallback={null}>
        <AdsHost />
      </Suspense>
      <BackToTop />
    </div>
  );
}
