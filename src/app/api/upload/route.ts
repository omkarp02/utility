import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/session";
import { memberGroup } from "@/lib/groups";

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await getUser();
        if (!user) throw new Error("Sign in first");
        const { groupId, kind } = JSON.parse(clientPayload || "{}") as { groupId?: string; kind?: string };
        if (kind === "avatar") {
          if (!pathname.startsWith(`avatars/${user._id.toHexString()}/`)) throw new Error("Bad path");
          return { allowedContentTypes: ["image/jpeg", "image/png", "image/webp"], maximumSizeInBytes: 4 * 1024 * 1024, addRandomSuffix: true };
        }
        if (!groupId || !(await memberGroup(user, groupId))) throw new Error("Not a member of this group");
        if (!pathname.startsWith(`receipts/${groupId}/`)) throw new Error("Bad path");
        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
          maximumSizeInBytes: 8 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(json);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
