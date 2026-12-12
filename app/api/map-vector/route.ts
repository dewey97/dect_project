import { NextResponse } from "next/server";
import type { MapVectorData } from "@/lib/types/map-vector";
import { createClient } from "@/lib/supabase/server";

// Live table edited in Map Studio: always read fresh (AGENTS.md §10.5).
// The phone Maps app keeps its own client-side copy after the first load.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: row, error: dbError } = await supabase
      .from("map_vectors")
      .select("data")
      .eq("id", "world")
      .maybeSingle();

    if (dbError) {
      console.error("[API /api/map-vector] DB fetch error:", dbError);
      return NextResponse.json(
        { success: false, error: dbError.message },
        { status: 500 },
      );
    }

    if (!row || !row.data) {
      return NextResponse.json(
        { success: false, error: "Unified world vector map data not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { success: true, data: row.data as MapVectorData, source: "database" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error: unknown) {
    console.error("[API /api/map-vector] GET error:", error);
    const errorMsg =
      error instanceof Error
        ? error.message
        : "Failed to fetch map vector data";
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 },
    );
  }
}
