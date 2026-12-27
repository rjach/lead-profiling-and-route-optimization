"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, ChevronRight } from "lucide-react";
import { cn } from "@/components/ui/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { OFFICE_TIME_ZONE } from "@/lib/config";
import { markNotificationsRead } from "@/server/notification-actions";
import type { NotificationView } from "@/server/types";
import { InviteAnswer } from "./invite-answer";

// The office's clock on server and phone alike, so the first paint and hydration agree.
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: OFFICE_TIME_ZONE,
});

function Row({ item, fresh }: { item: NotificationView; fresh: boolean }) {
  const content = (
    <>
      <span
        aria-hidden
        className={cn("mt-2 size-2 shrink-0 rounded-full", fresh ? "bg-accent" : "bg-transparent")}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn("text-body break-words", fresh ? "font-medium text-fg" : "text-fg-2")}>
          {item.title}
          {fresh ? <span className="sr-only">, new</span> : null}
        </span>
        <span className="text-body break-words text-fg-2">{item.body}</span>
        {item.invite ? (
          <InviteAnswer inviteId={item.invite.id} status={item.invite.status} teamLabel={item.invite.teamName} />
        ) : null}
        <time dateTime={item.createdAt} className="font-mono text-caption text-fg-3 tabular">
          {timeFormat.format(new Date(item.createdAt))}
        </time>
      </span>
      {item.url && !item.invite ? <ChevronRight aria-hidden className="mt-1 size-4 shrink-0 text-fg-3" /> : null}
    </>
  );
  const rowClass = "-mx-3 flex items-start gap-3 rounded-control px-3 py-3";
  return (
    <li className="border-b border-line last:border-b-0">
      {/* An invite is answered in place, so the row is not a link even when it names a page. */}
      {item.url && !item.invite ? (
        <Link href={item.url} className={cn(rowClass, "focus-ring transition-colors duration-quick hover:bg-hover active:bg-press")}>
          {content}
        </Link>
      ) : (
        <div className={rowClass}>{content}</div>
      )}
    </li>
  );
}

/**
 * The person's messages, newest first. Opening the page marks them read; the list keeps showing
 * which ones were new on this visit, and the sidebar badge clears. Messages that arrive while it
 * is open come in through a live refresh and are marked the same way.
 */
export function Inbox({ items }: { items: NotificationView[] }) {
  const router = useRouter();
  // Remembered across refreshes, so marking them read does not wipe the new markers.
  const [freshIds, setFreshIds] = React.useState<ReadonlySet<string>>(
    () => new Set(items.filter((item) => !item.read).map((item) => item.id)),
  );
  const hasUnread = items.some((item) => !item.read);

  const unseen = items.filter((item) => !item.read && !freshIds.has(item.id));
  if (unseen.length > 0) setFreshIds(new Set([...freshIds, ...unseen.map((item) => item.id)]));

  React.useEffect(() => {
    if (!hasUnread) return;
    void markNotificationsRead()
      .then((result) => {
        if (result.ok) router.refresh();
      })
      .catch(() => undefined);
  }, [hasUnread, router]);

  if (items.length === 0) {
    return (
      <EmptyState
        align="start"
        className="py-2"
        visual={<Bell className="size-6 text-fg-3" aria-hidden />}
        title="Nothing here yet"
        description="Team invites, new routes, route changes and follow-ups show up here. Turn on notifications to get them on your phone as well."
      />
    );
  }
  return (
    <ul className="flex flex-col">
      {items.map((item) => (
        <Row key={item.id} item={item} fresh={freshIds.has(item.id)} />
      ))}
    </ul>
  );
}
