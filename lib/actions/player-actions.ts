"use server";

import { createClient } from "@/lib/supabase/server";
import { requireAdminAuth } from "@/lib/auth/admin";

import { errorMessage } from "@/lib/utils/error-message";
export async function getPlayers() {
  try {
    await requireAdminAuth();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("profiles")
      .select(
        `
        *,
        play_sessions (count)
      `,
      )
      .eq("role", "player");

    if (error) throw error;
    return { success: true, data: data };
  } catch (error: unknown) {
    console.error("Error fetching players:", error);
    return {
      success: false,
      error: errorMessage(error),
      data: [],
    };
  }
}
