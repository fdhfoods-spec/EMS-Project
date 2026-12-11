"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronUp,
  Lightbulb,
  MessageCircle,
  Plus,
  Rocket,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

import { ideas as seedIdeas } from "@/lib/mock-data/ideas";
import { currentEmployee, getEmployeeById } from "@/lib/mock-data/employees";
import { ideaStatusMeta } from "@/lib/constants";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { Idea, IdeaStatus } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatCard } from "@/components/shared/stat-card";
import { EmployeeAvatar } from "@/components/shared/employee-avatar";

const impactVariant = {
  high: "danger",
  medium: "warning",
  low: "muted",
} as const;

const badgeVariant: Record<
  IdeaStatus,
  "muted" | "warning" | "info" | "soft" | "success"
> = {
  draft: "muted",
  review: "warning",
  approved: "info",
  building: "soft",
  shipped: "success",
};

const suggestedCategories = [
  "AI & Automation",
  "Culture",
  "Learning",
  "Process",
  "Wellness",
];

function IdeaCard({
  idea,
  upvoted,
  onUpvote,
}: {
  idea: Idea;
  upvoted: boolean;
  onUpvote: () => void;
}) {
  const author = getEmployeeById(idea.authorId);
  const status = ideaStatusMeta[idea.status];

  return (
    <Card interactive className="relative overflow-hidden p-4 sm:p-5">
      <div className="flex gap-3.5">
        <div className="flex shrink-0 flex-col items-center">
          <button
            type="button"
            onClick={onUpvote}
            aria-pressed={upvoted}
            aria-label={`Upvote ${idea.title}`}
            className={cn(
              "group flex w-11 flex-col items-center gap-0.5 rounded-2xl border py-2 transition-all active:scale-95",
              upvoted
                ? "border-primary/25 bg-primary-soft text-primary shadow-sm"
                : "border-border/70 bg-card/40 text-muted-foreground hover:border-primary/20 hover:bg-primary-soft/50 hover:text-primary",
            )}
          >
            <ChevronUp
              className={cn(
                "size-4 transition-transform",
                upvoted ? "" : "group-hover:-translate-y-0.5",
              )}
            />
            <span className="number-tabular text-[12px] font-bold">{idea.votes}</span>
          </button>
          <span className="mt-1.5 text-[8.5px] font-bold uppercase tracking-wider text-muted-foreground/50">
            votes
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={badgeVariant[idea.status]} size="sm">
              {status.label}
            </Badge>
            <Badge variant={impactVariant[idea.impact]} size="sm">
              {idea.impact} impact
            </Badge>
            <span className="ml-auto text-[10px] text-muted-foreground">
              {formatRelativeTime(idea.createdAt)}
            </span>
          </div>

          <h3 className="mt-2 text-[14px] font-bold leading-snug tracking-tight">
            {idea.title}
          </h3>
          <p className="mt-1 line-clamp-3 text-[12px] leading-relaxed text-muted-foreground">
            {idea.description}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1">
            {idea.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-secondary/80 px-1.5 py-0.5 text-[9.5px] font-medium text-muted-foreground"
              >
                #{tag}
              </span>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-2 border-t border-border/50 pt-3">
            {author ? (
              <EmployeeAvatar
                name={`${author.firstName} ${author.lastName}`}
                size="xs"
              />
            ) : null}
            <span className="truncate text-[10.5px] font-medium text-muted-foreground">
              {author ? `${author.firstName} ${author.lastName}` : "Anonymous"}
            </span>
            <span className="ml-auto flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
              <MessageCircle className="size-3" />
              {idea.comments}
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function IdeasBoard() {
  const [ideas, setIdeas] = useState(seedIdeas);
  const [voted, setVoted] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState("trending");
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("AI & Automation");

  const visible = useMemo(() => {
    const list = [...ideas];
    if (tab === "newest") {
      return list.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }
    if (tab === "shipped") {
      return list
        .filter((idea) => idea.status === "shipped")
        .sort((a, b) => b.votes - a.votes);
    }
    return list.sort((a, b) => b.votes - a.votes);
  }, [ideas, tab]);

  const totalVotes = ideas.reduce((sum, idea) => sum + idea.votes, 0);
  const shipped = ideas.filter((idea) => idea.status === "shipped").length;
  const myIdeas = ideas.filter((idea) => idea.authorId === currentEmployee.id).length;

  const toggleVote = (idea: Idea) => {
    const alreadyVoted = voted.has(idea.id);
    setVoted((previous) => {
      const next = new Set(previous);
      if (alreadyVoted) next.delete(idea.id);
      else next.add(idea.id);
      return next;
    });
    setIdeas((previous) =>
      previous.map((entry) =>
        entry.id === idea.id
          ? { ...entry, votes: entry.votes + (alreadyVoted ? -1 : 1) }
          : entry,
      ),
    );
    if (!alreadyVoted) {
      toast.success("Upvote added", {
        description: `“${idea.title}” now has more momentum.`,
      });
    }
  };

  const submitIdea = () => {
    if (!title.trim() || !description.trim()) return;
    const newIdea: Idea = {
      id: `idea-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      category,
      status: "draft",
      votes: 0,
      comments: 0,
      authorId: currentEmployee.id,
      createdAt: new Date().toISOString(),
      tags: category.split(" & ").slice(0, 2),
      impact: "medium",
    };
    setIdeas((previous) => [newIdea, ...previous]);
    setOpen(false);
    setTitle("");
    setDescription("");
    toast.success("Idea shared with the team", {
      description: "It's live in the Innovation Hub. Let the upvotes begin.",
    });
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          icon={<Lightbulb className="size-4" />}
          label="Ideas shared"
          value={ideas.length + 19}
          description="From across the team"
          tone="warning"
        />
        <StatCard
          icon={<TrendingUp className="size-4" />}
          label="Total upvotes"
          value={totalVotes + 61}
          description="Signal for what matters"
          tone="info"
        />
        <StatCard
          icon={<Rocket className="size-4" />}
          label="Shipped"
          value={shipped + 5}
          description="Ideas turned into reality"
          tone="success"
        />
        <StatCard
          icon={<Sparkles className="size-4" />}
          label="Your ideas"
          value={myIdeas}
          description="+240 innovation points"
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="h-9">
            <TabsTrigger value="trending" className="text-[11px]">
              Trending
            </TabsTrigger>
            <TabsTrigger value="newest" className="text-[11px]">
              Newest
            </TabsTrigger>
            <TabsTrigger value="shipped" className="text-[11px]">
              Shipped
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Button
          variant="gradient"
          size="sm"
          onClick={() => setOpen(true)}
          className="w-full sm:w-auto"
        >
          <Plus className="size-4" />
          Share an idea
        </Button>
      </div>

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-2">
        {visible.map((idea) => (
          <IdeaCard
            key={idea.id}
            idea={idea}
            upvoted={voted.has(idea.id)}
            onUpvote={() => toggleVote(idea)}
          />
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <div className="mb-2 grid size-10 place-items-center rounded-2xl bg-primary-soft text-primary">
              <Lightbulb className="size-5" />
            </div>
            <DialogTitle>Share an idea</DialogTitle>
            <DialogDescription>
              A small thought today could shape how we work tomorrow. Be specific,
              be bold.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 px-6">
            <div className="space-y-2">
              <Label htmlFor="idea-title">Idea title</Label>
              <Input
                id="idea-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. AI-generated sprint retro summaries"
                maxLength={80}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="idea-description">Description</Label>
              <Textarea
                id="idea-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What's the idea, who does it help, and why now?"
                className="min-h-28"
                maxLength={400}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="idea-category">Category</Label>
              <div className="flex flex-wrap gap-1.5">
                {suggestedCategories.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition-colors",
                      category === item
                        ? "border-primary/25 bg-primary-soft text-primary"
                        : "border-border/70 text-muted-foreground hover:bg-secondary",
                    )}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 px-6 pb-6 pt-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="gradient"
              onClick={submitIdea}
              disabled={!title.trim() || !description.trim()}
            >
              <CheckCircle2 className="size-4" />
              Publish idea
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
