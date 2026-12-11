import Link from "next/link";
import { ArrowUpRight, Pin } from "lucide-react";

import { announcements } from "@/lib/mock-data/announcements";
import { getEmployeeName } from "@/lib/mock-data/employees";
import {
  announcementCategoryMeta,
  priorityMeta,
} from "@/lib/constants";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { AnnouncementCategory } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

const badgeVariant: Record<
  AnnouncementCategory,
  "soft" | "info" | "warning" | "success" | "danger"
> = {
  company: "soft",
  policy: "info",
  celebration: "warning",
  product: "success",
  urgent: "danger",
};

export function AnnouncementsCard() {
  const items = announcements.slice(0, 3);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight sm:text-base">
            Announcements
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            Company updates picked for you
          </p>
        </div>
        <Link
          href="/connect"
          className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary-soft"
        >
          View all
          <ArrowUpRight className="size-3" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-1 pt-2">
        {items.map((announcement) => {
          const category = announcementCategoryMeta[announcement.category];
          const priority = priorityMeta[announcement.priority];
          return (
            <Link
              key={announcement.id}
              href="/connect"
              className="group relative -mx-2 flex gap-3 rounded-2xl p-2.5 transition-colors hover:bg-secondary/60"
            >
              <span
                className={cn(
                  "mt-1 h-auto w-[3px] shrink-0 self-stretch rounded-full",
                  announcement.priority === "high"
                    ? "bg-danger"
                    : announcement.priority === "normal"
                      ? "bg-primary/45"
                      : "bg-border",
                )}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
                  <Badge variant={badgeVariant[announcement.category]} size="sm">
                    {category.label}
                  </Badge>
                  {announcement.pinned ? (
                    <span className="inline-flex items-center gap-0.5 font-semibold text-warning">
                      <Pin className="size-2.5" />
                      Pinned
                    </span>
                  ) : null}
                  {announcement.priority === "high" ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-danger">
                      <span className={cn("size-1.5 rounded-full", priority.dot)} />
                      {priority.label}
                    </span>
                  ) : null}
                  <span className="ml-auto shrink-0">
                    {formatRelativeTime(announcement.publishedAt)}
                  </span>
                </div>
                <div className="mt-1 flex items-start gap-1.5">
                  <p className="text-[12.5px] font-semibold leading-snug text-foreground/90 transition-colors group-hover:text-foreground">
                    {announcement.title}
                  </p>
                  {!announcement.read ? (
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  ) : null}
                </div>
                <p className="mt-0.5 line-clamp-1 text-[11px] leading-snug text-muted-foreground">
                  {announcement.excerpt}
                </p>
                <p className="mt-1 text-[10px] font-medium text-muted-foreground/60">
                  by {getEmployeeName(announcement.authorId)}
                </p>
              </div>
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
