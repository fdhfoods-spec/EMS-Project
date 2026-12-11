"use client";

import { useRef } from "react";
import { Check, FileText, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  offerTemplates,
  templateVariables,
} from "@/lib/mock-data/onboarding";
import type { OfferTemplateId } from "@/types/onboarding";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/input";

const accentClass: Record<string, string> = {
  primary: "bg-primary-soft text-primary",
  success: "bg-success-soft text-success",
  info: "bg-info-soft text-info",
};

export function OfferLetterEditor({
  value,
  onChange,
  className,
}: {
  value: { templateId: OfferTemplateId; content: string };
  onChange: (next: { templateId: OfferTemplateId; content: string }) => void;
  className?: string;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertVariable = (key: string) => {
    const textarea = textareaRef.current;
    const token = `{{${key}}}`;
    const start = textarea?.selectionStart ?? value.content.length;
    const end = textarea?.selectionEnd ?? start;
    const next = `${value.content.slice(0, start)}${token}${value.content.slice(end)}`;
    onChange({ ...value, content: next });

    window.requestAnimationFrame(() => {
      if (!textarea) return;
      const position = start + token.length;
      textarea.focus();
      textarea.setSelectionRange(position, position);
    });
  };

  return (
    <div className={cn("space-y-4", className)}>
      <div>
        <div className="flex items-center justify-between gap-3">
          <Label>Offer letter template</Label>
          <Badge variant="soft" size="sm">
            <Sparkles className="size-3" />
            3 curated styles
          </Badge>
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {offerTemplates.map((template) => {
            const active = value.templateId === template.id;
            return (
              <button
                key={template.id}
                type="button"
                onClick={() =>
                  onChange({ templateId: template.id, content: template.content })
                }
                className={cn(
                  "relative rounded-2xl border p-3 text-left transition-all",
                  active
                    ? "border-primary/50 bg-primary-soft/30 ring-2 ring-primary/15"
                    : "border-border/60 bg-card/50 hover:border-border hover:bg-secondary/30",
                )}
                aria-pressed={active}
              >
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-lg",
                    accentClass[template.accent],
                  )}
                >
                  <FileText className="size-3.5" />
                </span>
                <p className="mt-2 text-[11.5px] font-semibold">{template.name}</p>
                <p className="mt-0.5 text-[9.5px] leading-snug text-muted-foreground">
                  {template.description}
                </p>
                {active ? (
                  <span className="absolute right-2.5 top-2.5 grid size-4 place-items-center rounded-full bg-primary text-white">
                    <Check className="size-2.5" />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="offer-letter-content">Letter content</Label>
          <span className="text-[9.5px] text-muted-foreground">
            {value.content.length} characters
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {templateVariables.map((variable) => (
            <Button
              key={variable.key}
              type="button"
              variant="outline"
              size="sm"
              className="h-6 rounded-full px-2 text-[9px] font-medium"
              onClick={() => insertVariable(variable.key)}
            >
              + {variable.label}
            </Button>
          ))}
        </div>
        <Textarea
          id="offer-letter-content"
          ref={textareaRef}
          value={value.content}
          onChange={(event) =>
            onChange({ ...value, content: event.target.value })
          }
          className="mt-2 min-h-[300px] resize-y font-mono text-[11px] leading-6"
          spellCheck={false}
        />
        <p className="mt-1.5 text-[9.5px] leading-relaxed text-muted-foreground">
          Variables like <span className="font-mono">{"{{employee_name}}"}</span>{" "}
          are replaced with real employee details in the preview and sent letter.
        </p>
      </div>
    </div>
  );
}
