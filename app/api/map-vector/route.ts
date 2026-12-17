import {
  brotliCompressSync,
  constants as zlibConstants,
  gzipSync,
} from "node:zlib";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Live table edited in Map Studio: always read fresh (AGENTS.md §10.5).
// The phone Maps app keeps its own client-side copy after the first load.
export const dynamic = "force-dynamic";

// The world map is ~3.7 MB of JSON. Next.js does not compress Route Handler responses,
// so the body is compressed here (br ~500 KB, gzip ~550 KB). The encoded bodies are kept
// in memory until `updated_at` changes, so a repeat request only reads one timestamp.
type Encoding = "br" | "gzip" | "identity";
let cached: {
  updatedAt: string;
  bodies: Partial<Record<Encoding, Buffer>>;
} | null = null;

function pickEncoding(acceptEncoding: string | null): Encoding {
  const accept = (acceptEncoding || "").toLowerCase();
  if (/\bbr\b/.test(accept)) return "br";
  if (/\bgzip\b/.test(accept)) return "gzip";
  return "identity";
}

function encode(json: Buffer, encoding: Encoding): Buffer {
  if (encoding === "br") {
    return brotliCompressSync(json, {
      params: {
        [zlibConstants.BROTLI_PARAM_QUALITY]: 5,
        [zlibConstants.BROTLI_PARAM_SIZE_HINT]: json.length,
      },
    });
  }
  if (encoding === "gzip") return gzipSync(json, { level: 6 });
  return json;
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();

    const { data: meta, error: metaError } = await supabase
      .from("map_vectors")
      .select("updated_at")
      .eq("id", "world")
      .maybeSingle();

    if (metaError) {
      console.error("[API /api/map-vector] DB fetch error:", metaError);
      return NextResponse.json(
        { success: false, error: metaError.message },
        { status: 500 },
      );
    }
    if (!meta) {
      return NextResponse.json(
        { success: false, error: "Unified world vector map data not found" },
        { status: 404 },
      );
    }

    const updatedAt = String(meta.updated_at ?? "");
    if (!cached || cached.updatedAt !== updatedAt) {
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
      const json = Buffer.from(
        JSON.stringify({ success: true, data: row.data, source: "database" }),
      );
      cached = { updatedAt, bodies: { identity: json } };
    }

    const encoding = pickEncoding(request.headers.get("accept-encoding"));
    const body = (cached.bodies[encoding] ??= encode(
      cached.bodies.identity!,
      encoding,
    ));

    const headers: Record<string, string> = {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      Vary: "Accept-Encoding",
      "Content-Length": String(body.length),
    };
    if (encoding !== "identity") headers["Content-Encoding"] = encoding;

    return new Response(new Uint8Array(body), { headers });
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
