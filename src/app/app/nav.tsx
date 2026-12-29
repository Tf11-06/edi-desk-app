"use client";

import { History, Settings, Upload, UserPlus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/app", label: "Convert", icon: Upload },
  { href: "/app/history", label: "History", icon: History },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export function AppNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const path = usePathname();
  const items = isAdmin ? [...ITEMS, { href: "/app/admin", label: "Early access", icon: UserPlus }] : ITEMS;
  return (
    <nav aria-label="Main" className="mt-5 flex gap-1 lg:mt-8 lg:flex-col">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/app" ? path === "/app" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors ${
              active ? "bg-white/[0.12] font-medium text-white" : "text-white/75 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
