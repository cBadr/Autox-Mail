"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Home, Users, Mail, Send, FileText, Settings, LogOut, ShieldCheck, ScrollText, Archive } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "./ui/button";

const nav = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/accounts", label: "Email Accounts", icon: Mail },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/messages", label: "Messages", icon: FileText },
  { href: "/campaigns", label: "Campaigns", icon: Send },
  { href: "/audit", label: "Audit Log", icon: ScrollText },
  { href: "/backup", label: "Backup", icon: Archive },
  { href: "/users", label: "Users", icon: ShieldCheck, adminOnly: true },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ role, username }: { role: string; username: string }) {
  const pathname = usePathname();
  return (
    <aside className="flex h-screen w-64 flex-col border-r bg-card">
      <div className="flex h-14 items-center border-b px-4">
        <Link href="/" className="text-lg font-bold">Autox-Mail</Link>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {nav.filter((n) => !n.adminOnly || role === "ADMIN").map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-primary text-primary-foreground" : "hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t p-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-xs">
            <div className="font-semibold">{username}</div>
            <div className="text-muted-foreground">{role}</div>
          </div>
          <ThemeToggle />
        </div>
        <form action="/api/auth/logout" method="post">
          <Button type="submit" variant="outline" size="sm" className="w-full">
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </form>
      </div>
    </aside>
  );
}
