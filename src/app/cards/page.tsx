import CardsClient from "./CardsClient";
import { cardsView } from "@/lib/server/cards";
import { ensureSeeded } from "@/lib/server/seed";

export const dynamic = "force-dynamic";

export default function CardsPage() {
  ensureSeeded();
  return <CardsClient initial={cardsView()} />;
}
