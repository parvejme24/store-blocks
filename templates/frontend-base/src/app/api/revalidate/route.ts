import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";

/**
 * Triggers on-demand Next.js ISR/SSR cache revalidation when an admin
 * publishes updated landing content from the dashboard.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { path?: string; id?: string };
    const targetPath =
      typeof body.path === "string" && body.path.startsWith("/") ? body.path : "/";

    revalidatePath(targetPath);
    if (body.id) {
      revalidatePath(`/themes/${body.id}`);
    }

    return NextResponse.json({ revalidated: true, path: targetPath });
  } catch (error) {
    return NextResponse.json(
      { revalidated: false, message: error instanceof Error ? error.message : "Revalidation failed" },
      { status: 500 }
    );
  }
}
