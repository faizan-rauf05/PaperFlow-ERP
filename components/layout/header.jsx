"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Menu,
  Bell,
  User,
  LogOut,
  Settings,
  ChevronDown,
  PanelLeftClose,
  PanelLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "./global-search";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/theme-toggle";
import { useSidebar } from "./dashboard-shell";
import { cn } from "@/lib/utils";
import api from "@/lib/api/client";
import { NotificationItem } from "@/components/notifications/notification-item";

const POLL_INTERVAL_MS = 30000;

/** Short synthesized chime — avoids shipping/hosting an audio asset. */
function playChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.32);
    osc.onended = () => ctx.close();
  } catch {
    // Autoplay/audio restrictions — fail silently, the badge + toast still show.
  }
}

export function Header({
  userName,
  userRole,
  onMenuClick,
  onToggleSidebar,
  onLogout,
}) {
  const { sidebarOpen } = useSidebar();
  const router = useRouter();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(true);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const prevUnreadCountRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await api.get("/notifications");
      const list = data.notifications || [];
      const unread = data.unreadCount || 0;

      if (prevUnreadCountRef.current !== null && unread > prevUnreadCountRef.current) {
        const newest = list[0];
        toast(newest?.title || "New notification", {
          description: newest?.message,
        });
        playChime();
      }
      prevUnreadCountRef.current = unread;

      setNotifications(list);
      setUnreadCount(unread);
    } catch {
      // Polling failures shouldn't disrupt the UI.
    } finally {
      setLoadingNotifications(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  const visibleNotifications = onlyUnread ? notifications.filter((n) => !n.read) : notifications;

  const handleNotificationClick = (n) => {
    if (!n.read) {
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
      api.patch(`/notifications/${n.id}`).catch(() => {});
    }
    if (n.link) router.push(n.link);
  };

  const handleMarkAllRead = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setNotifications((prev) => prev.map((x) => ({ ...x, read: true })));
    setUnreadCount(0);
    try {
      await api.patch("/notifications/read-all");
    } catch {
      fetchNotifications();
    }
  };

  const initials =
    userName
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase() || "U";

  return (
    <header className="flex h-14 items-center gap-3 border-b bg-card px-4 lg:px-6">
      {/* Mobile menu button */}
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuClick}
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Desktop sidebar toggle */}
      <Button
        variant="ghost"
        size="icon"
        className="hidden lg:flex"
        onClick={onToggleSidebar}
      >
        {sidebarOpen ? (
          <PanelLeftClose className="h-5 w-5" />
        ) : (
          <PanelLeft className="h-5 w-5" />
        )}
      </Button>

      {/* Search */}
      <div className="flex-1 max-w-md">
        <GlobalSearch role={userRole?.toUpperCase()} />
      </div>

      {/* Right side */}
      <div className="flex flex-1 items-center justify-end gap-2">
        <ThemeToggle />

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[26rem] max-w-[calc(100vw-1rem)] p-0">
            <div className="flex items-center justify-between px-3 py-2">
              <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-auto px-2 py-1 text-xs text-primary"
                  onClick={handleMarkAllRead}
                >
                  Mark all as read
                </Button>
              )}
            </div>
            <div className="flex gap-1 px-3 pb-2" role="group" aria-label="Show">
              {[
                { key: false, label: "All" },
                { key: true, label: `Unread${unreadCount ? ` (${unreadCount})` : ""}` },
              ].map((f) => (
                <button
                  key={String(f.key)}
                  type="button"
                  aria-pressed={onlyUnread === f.key}
                  onClick={(e) => {
                    e.preventDefault();
                    setOnlyUnread(f.key);
                  }}
                  className={cn(
                    "rounded-full border px-3 py-0.5 text-xs transition-colors",
                    onlyUnread === f.key
                      ? "border-primary bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <DropdownMenuSeparator className="m-0" />
            <ScrollArea className="h-96">
              {loadingNotifications ? (
                <div className="py-6 text-center text-sm text-muted-foreground">Loading…</div>
              ) : visibleNotifications.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  {onlyUnread ? "You're all caught up" : "No notifications yet"}
                </div>
              ) : (
                visibleNotifications.map((n) => (
                  <DropdownMenuItem
                    key={n.id}
                    className={cn("cursor-pointer rounded-none border-b px-3 py-3 last:border-b-0", !n.read && "bg-muted/40")}
                    onSelect={(e) => {
                      e.preventDefault();
                      handleNotificationClick(n);
                    }}
                  >
                    <NotificationItem notification={n} />
                  </DropdownMenuItem>
                ))
              )}
            </ScrollArea>
            <DropdownMenuSeparator className="m-0" />
            <DropdownMenuItem
              className="cursor-pointer justify-center rounded-none py-2.5 text-sm font-medium text-primary"
              onSelect={() => router.push(`/dashboard/${String(userRole).toLowerCase()}/notifications`)}
            >
              View all notifications
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 pl-2 pr-3">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="hidden md:flex flex-col items-start">
                <span className="text-sm font-medium leading-tight">{userName}</span>
                <span className="text-caption capitalize leading-tight">
                  {userRole}
                </span>
              </div>
              <ChevronDown className="h-4 w-4 hidden md:block text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <User className="mr-2 h-4 w-4" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onLogout?.()}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
