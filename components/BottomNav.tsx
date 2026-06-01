"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Dumbbell,
  Beef,
  Scale,
  Camera,
  CalendarRange,
  Settings,
  type LucideIcon,
} from "lucide-react";

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/training", label: "TRAIN", icon: Dumbbell },
  { href: "/protein",  label: "FUEL",  icon: Beef },
  { href: "/weight",   label: "MASS",  icon: Scale },
  { href: "/photos",   label: "FRAME", icon: Camera },
  { href: "/cycle",    label: "CYCLE", icon: CalendarRange },
  { href: "/settings", label: "SET",   icon: Settings },
];

export default function BottomNav() {
  const pathname = usePathname();
  if (
    pathname?.startsWith("/onboarding") ||
    pathname === "/login" ||
    pathname?.startsWith("/auth")
  )
    return null;
  return (
    <nav className="fixed bottom-0 inset-x-0 z-50 bg-stone-950 border-t border-stone-800 grid grid-cols-6">
      {TABS.map(t => {
        const active = pathname.startsWith(t.href);
        const Icon = t.icon;
        return (
          <Link key={t.href} href={t.href}
            data-testid="bottom-nav-link"
            data-nav={t.href}
            data-active={active ? "true" : "false"}
            className={`flex flex-col items-center justify-center min-h-[44px] py-2 text-[10px] font-display tracking-widest ${active ? "text-brand" : "text-stone-500"}`}>
            <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
            <span className="mt-1">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
