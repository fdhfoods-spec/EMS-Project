import Link from "next/link";
import { Compass } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Logo } from "@/components/shared/logo";

export default function NotFound() {
  return (
    <div className="app-aurora grid min-h-dvh place-items-center px-6">
      <div className="w-full max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="mx-auto grid size-16 place-items-center rounded-3xl border border-border/70 bg-card/70 text-primary shadow-soft backdrop-blur">
          <Compass className="size-7" />
        </div>
        <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
          Off the map
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          This orbit doesn&apos;t exist
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The page you&apos;re looking for may have moved, or it&apos;s still
          being built in a future phase.
        </p>
        <Button asChild variant="gradient" className="mt-6">
          <Link href="/workspace">Back to workspace</Link>
        </Button>
      </div>
    </div>
  );
}
