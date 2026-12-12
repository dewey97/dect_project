"use client";

import { useRouter } from "next/navigation";
import { HotspotEditor } from "./hotspot-editor";
import type { ReinvestigateHotspotConfig } from "@/lib/actions/board-actions";
import type { DbCaseEvidence } from "@/lib/types/database";

interface Scene360StudioClientProps {
  caseId: string;
  cases: { slug: string; title: string }[];
  initialConfig: {
    panorama_url?: string | null;
    scene_360_url?: string | null;
  } | null;
  initialHotspots: ReinvestigateHotspotConfig[];
  evidence: DbCaseEvidence[];
}

export function Scene360StudioClient({
  caseId,
  initialConfig,
  initialHotspots,
  evidence,
}: Scene360StudioClientProps) {
  const router = useRouter();

  return (
    <HotspotEditor
      caseId={caseId}
      imageUrl={initialConfig?.scene_360_url ?? null}
      fallbackImageUrl={initialConfig?.panorama_url ?? null}
      initialHotspots={initialHotspots}
      evidence={evidence}
      onConfigSaved={() => router.refresh()}
    />
  );
}
