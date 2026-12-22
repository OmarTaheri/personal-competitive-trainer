import { NextResponse } from "next/server";
import { z } from "zod";
import { cardsView, gradeCard } from "@/lib/server/cards";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(cardsView());
}

const Body = z.object({ id: z.number().int(), grade: z.enum(["forgot", "partly", "good"]), keyIdea: z.string().max(2000).optional(), sec: z.number().min(0).default(0) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  try {
    gradeCard(parsed.data.id, parsed.data.grade, parsed.data.keyIdea, parsed.data.sec);
    return NextResponse.json(cardsView());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
