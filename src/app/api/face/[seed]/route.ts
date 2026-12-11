import { createAvatar } from "@dicebear/core";
import * as avataaars from "@dicebear/avataaars";

// Cartoon faces ("Avataaars" by Pablo Stanley, free for personal and commercial use), drawn per seed.
export async function GET(_req: Request, { params }: { params: Promise<{ seed: string }> }) {
  const { seed } = await params;
  const svg = createAvatar(avataaars, {
    seed: decodeURIComponent(seed).slice(0, 80),
    backgroundColor: ["transparent"],
    accessories: ["prescription01", "prescription02", "round", "kurt"],
    accessoriesProbability: 20,
    facialHairProbability: 15,
    top: ["bigHair", "bob", "bun", "curly", "curvy", "dreads01", "frizzle", "fro", "longButNotTooLong", "miaWallace", "straight01", "straight02", "straightAndStrand", "shortCurly", "shortFlat", "shortRound", "shortWaved", "sides", "theCaesar", "theCaesarAndSidePart", "dreads02", "shavedSides"],
    mouth: ["smile", "default", "twinkle", "tongue"],
    eyes: ["default", "happy", "wink", "squint", "side", "surprised"],
    eyebrows: ["default", "defaultNatural", "raisedExcited", "raisedExcitedNatural", "upDownNatural"],
  }).toString();
  return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=31536000, immutable" } });
}
