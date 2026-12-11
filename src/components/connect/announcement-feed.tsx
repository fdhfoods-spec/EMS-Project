"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock3,
  Heart,
  Megaphone,
  MessageCircle,
  Paperclip,
  Pin,
} from "lucide-react";
import { toast } from "sonner";

import { announcements } from "@/lib/mock-data/announcements";
import { getEmployeeById } from "@/lib/mock-data/employees";
import {
  announcementCategoryMeta,
  priorityMeta,
} from "@/lib/constants";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { Announcement, AnnouncementCategory } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SectionHeading } from "@/components/shared/section-heading";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";

const categoryBadge: Record<
  AnnouncementCategory,
  "soft" | "info" | "warning" | "success" | "danger"
> = {
  company: "soft",
  policy: "info",
  celebration: "warning",
  product: "success",
  urgent: "danger",
};

const filters = [
  { value: "all", label: "All updates" },
  { value: "company", label: "Company" },
  { value: "product", label: "Product" },
  { value: "celebration", label: "Celebrations" },
  { value: "policy", label: "Policy" },
];

function FeaturedAnnouncement({
  announcement,
  liked,
  onLike,
}: {
  announcement: Announcement;
  liked: boolean;
  onLike: () => void;
}) {
  const author = getEmployeeById(announcement.authorId);
  const category = announcementCategoryMeta[announcement.category];

  return (
    <Card className="relative overflow-hidden border-primary/15 bg-[linear-gradient(135deg,hsl(var(--primary)/0.11),hsl(var(--card))_46%,hsl(var(--info)/0.07))] p-0">
      <div className="pointer-events-none absolute -right-16 -top-24 size-64 rounded-full bg-primary/15 blur-3xl" />
      <div className="dot-grid pointer-events-none absolute inset-0 opacity-[0.18] [mask-image:radial-gradient(circle_at_85%_10%,black,transparent_55%)]" />
      <div className="relative p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="soft" size="sm">
            <Megaphone className="size-3" />
            Featured
          </Badge>
          <Badge variant={categoryBadge[announcement.category]} size="sm">
            {category.label}
          </Badge>
          {announcement.priority === "high" ? (
            <Badge variant="danger" size="sm">
              High priority
            </Badge>
          ) : null}
          <span className="ml-auto inline-flex items-center gap-1 text-[10.5px] font-medium text-muted-foreground">
            <Pin className="size-3" />
            {formatRelativeTime(announcement.publishedAt)}
          </span>
        </div>

        <h2 className="mt-3 max-w-2xl text-[23px] font-bold leading-[1.15] tracking-[-0.03em] sm:text-[27px]">
          {announcement.title}
        </h2>
        <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted-foreground sm:text-[13px]">
          {announcement.body}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            {author ? (
              <EmployeeAvatar
                name={`${author.firstName} ${author.lastName}`}
                status={author.status}
                size="sm"
              />
            ) : null}
            <div>
              <p className="text-[11.5px] font-semibold">
                {author ? `${author.firstName} ${author.lastName}` : "Orbit team"}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {author?.designation ?? "People Experience"}
              </p>
            </div>
          </div>

          {announcement.attachmentCount ? (
            <Badge variant="outline-muted" size="sm" className="ml-1">
              <Paperclip className="size-2.5" />
              {announcement.attachmentCount} attachment
            </Badge>
          ) : null}

          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 bg-card/60 text-[11px]"
              onClick={() =>
                toast("Added to your calendar", {
                  description: "Orbit 2.0 launch walkthrough · Friday, 4:00 PM.",
                })
              }
            >
              Add to calendar
            </Button>
            <Button
              variant="gradient"
              size="sm"
              className="h-8 text-[11px]"
              onClick={() =>
                toast("Full update", {
                  description:
                    "Announcement reading view arrives with the communications module.",
                })
              }
            >
              Read update
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3 border-t border-border/50 pt-3">
          <button
            type="button"
            onClick={onLike}
            aria-pressed={liked}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors",
              liked
                ? "bg-danger-soft text-danger"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            <Heart className={cn("size-3.5", liked && "fill-current")} />
            {announcement.reactions + (liked ? 1 : 0)} reactions
          </button>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <MessageCircle className="size-3.5" />8 comments
          </span>
        </div>
      </div>
    </Card>
  );
}

function AnnouncementRow({
  announcement,
  liked,
  onLike,
}: {
  announcement: Announcement;
  liked: boolean;
  onLike: () => void;
}) {
  const author = getEmployeeById(announcement.authorId);
  const category = announcementCategoryMeta[announcement.category];
  const priority = priorityMeta[announcement.priority];

  return (
    <Card interactive className="relative overflow-hidden p-4 sm:p-5">
      <div className="flex gap-3">
        <span
          className={cn(
            "w-[3px] shrink-0 self-stretch rounded-full",
            announcement.priority === "high"
              ? "bg-danger"
              : announcement.priority === "normal"
                ? "bg-primary/40"
                : "bg-border",
          )}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={categoryBadge[announcement.category]} size="sm">
              {category.label}
            </Badge>
            {announcement.priority === "high" ? (
              <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-danger">
                <span className={cn("size-1.5 rounded-full", priority.dot)} />
                High priority
              </span>
            ) : null}
            {!announcement.read ? (
              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wider text-primary">
                New
              </span>
            ) : null}
            <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-muted-foreground">
              <Clock3 className="size-2.5" />
              {formatRelativeTime(announcement.publishedAt)}
            </span>
          </div>

          <h3 className="mt-2 text-[14px] font-bold leading-snug tracking-tight">
            {announcement.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground">
            {announcement.excerpt}
          </p>

          <div className="mt-3 flex items-center gap-2 border-t border-border/50 pt-2.5">
            {author ? (
              <EmployeeAvatar
                name={`${author.firstName} ${author.lastName}`}
                size="xs"
              />
            ) : null}
            <span className="truncate text-[10.5px] font-medium text-muted-foreground">
              {author ? `${author.firstName} ${author.lastName}` : "Orbit team"}
            </span>
            <button
              type="button"
              onClick={onLike}
              aria-pressed={liked}
              className={cn(
                "ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-semibold transition-colors",
                liked
                  ? "text-danger"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              <Heart className={cn("size-3", liked && "fill-current")} />
              {announcement.reactions + (liked ? 1 : 0)}
            </button>
            <span className="inline-flex items-center gap-1 text-[10.5px] text-muted-foreground">
              <MessageCircle className="size-3" />
              {announcement.id === "ann-002" ? 4 : 2}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function AnnouncementFeed() {
  const [filter, setFilter] = useState("all");
  const [liked, setLiked] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    if (filter === "all") return announcements;
    return announcements.filter(
      (announcement) => announcement.category === filter,
    );
  }, [filter]);

  const featured =
    filter === "all"
      ? filtered.find((announcement) => announcement.pinned) ?? filtered[0]
      : undefined;
  const rows = filtered.filter(
    (announcement) => announcement.id !== featured?.id,
  );

  const toggleLike = (announcement: Announcement) => {
    const isLiked = liked.has(announcement.id);
    setLiked((previous) => {
      const next = new Set(previous);
      if (isLiked) next.delete(announcement.id);
      else next.add(announcement.id);
      return next;
    });
    if (!isLiked) {
      toast(`${announcement.title}`, {
        description: "Reaction sent. The team will feel the love.",
        icon: <Heart className="size-4 text-danger" />,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <SectionHeading
          title="The feed"
          description="Company news, launches, and everything worth knowing"
        />
        <div className="hide-scrollbar -mx-1 overflow-x-auto px-1 sm:mx-0">
          <Tabs value={filter} onValueChange={setFilter}>
            <TabsList className="h-9">
              {filters.map((item) => (
                <TabsTrigger
                  key={item.value}
                  value={item.value}
                  className="text-[11px]"
                >
                  {item.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>

      {featured ? (
        <FeaturedAnnouncement
          announcement={featured}
          liked={liked.has(featured.id)}
          onLike={() => toggleLike(featured)}
        />
      ) : null}

      <div className="grid gap-3 sm:gap-4">
        {rows.map((announcement) => (
          <AnnouncementRow
            key={announcement.id}
            announcement={announcement}
            liked={liked.has(announcement.id)}
            onLike={() => toggleLike(announcement)}
          />
        ))}
        {rows.length === 0 && !featured ? (
          <Card className="p-10 text-center">
            <p className="text-sm font-semibold">No updates in this space yet</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              New announcements will appear here.
            </p>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
