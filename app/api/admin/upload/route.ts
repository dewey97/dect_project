import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAdminAuth } from "@/lib/auth/admin";
import { normalizeCaseId } from "@/lib/cases/case-id";

export const dynamic = "force-dynamic";

const MAX_BYTES = 15 * 1024 * 1024;
const ALLOWED_PREFIXES = ["image/", "audio/", "video/"];

export async function POST(req: NextRequest) {
  try {
    await requireAdminAuth();
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const caseId = formData.get("caseId") as string | null;
    const subfolder =
      ((formData.get("subfolder") as string) || "misc").replace(
        /[^a-zA-Z0-9_-]/g,
        "",
      ) || "misc";

    if (!file) {
      return NextResponse.json(
        { success: false, error: "Tệp tin không được để trống" },
        { status: 400 },
      );
    }
    if (!ALLOWED_PREFIXES.some((prefix) => file.type.startsWith(prefix))) {
      return NextResponse.json(
        { success: false, error: "Chỉ nhận ảnh, âm thanh hoặc video" },
        { status: 400 },
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { success: false, error: "Tệp lớn hơn 15 MB" },
        { status: 400 },
      );
    }
    if (!caseId) {
      return NextResponse.json(
        { success: false, error: "Thiếu mã vụ án (caseId)" },
        { status: 400 },
      );
    }

    const slug = normalizeCaseId(caseId);
    const supabase = await createClient();

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `cases/${slug}/${subfolder}/${Date.now()}_${safeName}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadError } = await supabase.storage
      .from("evidence-assets")
      .upload(filePath, buffer, {
        contentType: file.type,
        // Tên tệp có timestamp nên không bao giờ ghi đè: cache 1 năm an toàn.
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data: pubData } = supabase.storage
      .from("evidence-assets")
      .getPublicUrl(filePath);

    return NextResponse.json({
      success: true,
      url: pubData.publicUrl,
      path: filePath,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
