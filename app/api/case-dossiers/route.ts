import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { normalizeCaseId } from "@/lib/cases/case-id";

import { errorMessage } from "@/lib/utils/error-message";
export const dynamic = "force-dynamic";

/**
 * API đọc danh sách các bộ hồ sơ của một vụ án (công khai).
 * GET /api/case-dossiers?case=case_000
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const caseParam =
    searchParams.get("case") ||
    searchParams.get("case_id") ||
    searchParams.get("caseId");

  if (!caseParam) {
    return NextResponse.json(
      { success: false, error: "Missing required parameter 'case'" },
      { status: 400 },
    );
  }

  const caseSlug = normalizeCaseId(caseParam);

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("case_dossiers")
      .select("*")
      .eq("case_id", caseSlug)
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true, data: data ?? [] });
  } catch (err: unknown) {
    const msg = errorMessage(err);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
