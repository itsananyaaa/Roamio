import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function handleAccountDelete() {
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();

  if (!supabase || !admin) {
    return NextResponse.json(
      {
        error: {
          code: "SUPABASE_UNCONFIGURED",
          message:
            "Account deletion requires configured Supabase server and admin credentials.",
        },
      },
      { status: 503 }
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      {
        error: {
          code: "UNAUTHORIZED",
          message: "You must be signed in to delete your account.",
        },
      },
      { status: 401 }
    );
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);

  if (deleteError) {
    console.error("[api/account/delete] error:", deleteError.message);
    return NextResponse.json(
      {
        error: {
          code: "DELETE_FAILED",
          message: "Unable to delete account at this time.",
        },
      },
      { status: 500 }
    );
  }

  await supabase.auth.signOut();

  return NextResponse.json(
    {
      data: { deleted: true, userId: user.id },
      meta: { provenance: "verified" },
    },
    { status: 200 }
  );
}

export async function POST() {
  return handleAccountDelete();
}

export async function DELETE() {
  return handleAccountDelete();
}
