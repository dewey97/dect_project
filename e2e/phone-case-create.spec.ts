import { expect, test } from "@playwright/test";
import { getAdminClient, isE2EDbAvailable } from "./helpers/db-admin";

test.use({ storageState: "e2e/.auth/admin.json" });

test.describe("Phone Case Custom App & Deep Clone (P29)", () => {
  test.beforeEach(async ({}, testInfo) => {
    if (!process.env.E2E_ADMIN_EMAIL || !process.env.E2E_ADMIN_PASSWORD) {
      testInfo.skip(
        true,
        "Cần biến môi trường E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD cho admin spec",
      );
    }
  });

  test("Temporary case receives custom app and phone simulator renders it", async ({
    page,
    request,
  }, testInfo) => {
    // 1. Kiểm tra môi trường DB ghi an toàn
    if (!isE2EDbAvailable()) {
      testInfo.skip(
        true,
        "Môi trường test không có DB ghi (E2E_SUPABASE_URL chưa cấu hình)",
      );
      return;
    }
    const supabase = getAdminClient();
    if (!supabase) {
      testInfo.skip(true, "Không khởi tạo được Supabase admin client");
      return;
    }

    // 2. Kiểm tra xem bảng case_phone_apps (migration 30-34) đã có trên database chưa
    const probeRes = await request.get("/api/phone-data/apps?caseId=case_000");
    if (!probeRes.ok()) {
      testInfo.skip(true, "API phone-data không phản hồi thành công");
      return;
    }
    const probeJson = await probeRes.json();
    // Nếu source là 'default' và bảng DB chưa sẵn sàng cho custom apps
    if (probeJson.source !== "supabase") {
      testInfo.skip(
        true,
        "Database chưa chạy migration 30–34 (case_phone_apps). Bỏ qua test P29.",
      );
      return;
    }

    const tempCaseSlug = `e2e_phone_${Date.now()}`;

    try {
      // Đảm bảo case tạm tồn tại trong bảng cases để thỏa mãn FK constraint
      await supabase.from("cases").upsert({
        slug: tempCaseSlug,
        title: "Vụ Án Tạm E2E",
        status: "DRAFT",
      });

      // 3. Mở Phone Studio cho case tạm thời
      await page.goto(`/studio/phone?case=${tempCaseSlug}`);

      // 4. Tab Device (mặc định) chứa phần Ứng dụng: chọn loại app và bấm Thêm
      const appSelect = page.getByLabel("Chọn app để thêm");
      await expect(appSelect).toBeVisible({ timeout: 10_000 });
      await appSelect.selectOption("notes");
      await page.getByRole("button", { name: "Thêm app" }).click();

      // 5. Phone Simulator bên phải render app mới (tên mặc định "Ghi chú")
      const renderedApp = page.locator('button[title*="Ghi chú"]');
      await expect(renderedApp).toBeVisible({ timeout: 10_000 });
    } finally {
      // Dọn sạch case tạm và các bảng liên quan (ON DELETE CASCADE)
      try {
        await supabase.from("cases").delete().eq("slug", tempCaseSlug);
      } catch {}
    }
  });
});
