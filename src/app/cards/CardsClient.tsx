"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Card, CardsView } from "@/lib/server/cards";
import { api, C, diffColor, refreshHeader } from "@/lib/ui";

type Grade = "forgot" | "partly" | "good";
const GRADES: { id: Grade; key: string; label: string; sub: string; color: string }[] = [
  { id: "forgot", key: "1", label: "Forgot", sub: "full re-solve tomorrow", color: C.red },
  { id: "partly", key: "2", label: "Partly", sub: "back soon", color: C.amber },
  { id: "good", key: "3", label: "Got it", sub: "back much later", color: C.green },
];

/** Recall cards: remember the solution first, then reveal what you wrote and grade yourself. */
export default function CardsClient({ initial }: { initial: CardsView }) {
  const [v, setV] = useState(initial);
  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Recall</h1>
          <p className="text-sm text-mute">Remember the solution without coding it. About two minutes per card.</p>
        </div>
        <span className="num text-sm text-mute">{v.left} left · {v.doneToday} done today</span>
      </div>
      {v.card ? <CardView key={v.card.id} card={v.card} onDone={setV} /> : (
        <div className="card card-pad py-12 text-center">
          <div className="text-lg font-semibold">{v.doneToday ? "Cards done for today" : "No cards due today"}</div>
          <p className="mx-auto mt-1 max-w-md text-sm text-mute">
            {v.waiting > 0 ? `${v.waiting} more are due and will come over the next days. You can raise the daily limit in Settings.` : "Every problem you solve comes back here as a card before you have to solve it again."}
          </p>
          <Link href="/train" className="btn btn-primary mt-5">Go to training →</Link>
        </div>
      )}
    </div>
  );
}

function CardView({ card, onDone }: { card: Card; onDone: (v: CardsView) => void }) {
  const [idea, setIdea] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const start = useRef(Date.now());
  const n = card.note;
  const hasNote = !!(n.keyIdea || n.code || n.notes);

  const grade = useCallback(async (g: Grade) => {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      const nv = await api<CardsView>("/api/cards", { id: card.id, grade: g, keyIdea: idea.trim() || undefined, sec: (Date.now() - start.current) / 1000 });
      refreshHeader();
      onDone(nv);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }, [busy, card.id, idea, onDone]);

  useEffect(() => {
    if (!shown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input, textarea")) return;
      const g = GRADES.find((x) => x.key === e.key);
      if (g) { e.preventDefault(); grade(g.id); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shown, grade]);

  return (
    <div className="card space-y-5 p-6">
      <div>
        <div className="text-sm" style={{ color: diffColor(card.difficulty) }}>{card.difficulty}</div>
        <h2 className="font-mono text-3xl leading-tight">{card.title}</h2>
        <a className="mt-1 inline-block text-sm text-accent hover:underline" href={card.url} target="_blank" rel="noreferrer">Read the problem again ↗</a>
      </div>

      <div>
        <label htmlFor="idea" className="font-semibold">Pattern, key idea and complexity, from memory</label>
        <textarea id="idea" className="input mt-2 min-h-24" autoFocus value={idea} readOnly={shown} onChange={(e) => setIdea(e.target.value)}
          placeholder="e.g. sliding window, shrink while there is a duplicate, O(n)"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !shown) { e.preventDefault(); e.currentTarget.blur(); setShown(true); } }} />
      </div>

      {!shown ? (
        <button className="btn btn-primary w-full !py-3" onClick={() => setShown(true)}>Reveal (Enter)</button>
      ) : (
        <>
          <div className="space-y-3 rounded-md border border-line bg-panel2 p-4">
            <Line label="Pattern">{card.topic}</Line>
            <Line label="Key idea">{n.keyIdea ?? <span className="text-mute">Not written down yet. What you typed above is saved as your key idea.</span>}</Line>
            {n.complexity && <Line label="Complexity">{n.complexity}</Line>}
            {n.notes && <Line label="Notes"><span className="whitespace-pre-wrap">{n.notes}</span></Line>}
            {n.code && <pre className="max-h-80 overflow-auto rounded-md bg-bg p-3 font-mono text-xs scroll-thin">{n.code}</pre>}
            {!!n.images.length && <div className="flex flex-wrap gap-2">{n.images.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="Your drawing" className="h-24 rounded-md border border-line object-cover" /></a>)}</div>}
            {!hasNote && card.videoUrl && <a className="btn !text-sm" href={card.videoUrl} target="_blank" rel="noreferrer">Check with the NeetCode video ↗</a>}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {GRADES.map((g) => (
              <button key={g.id} disabled={busy} onClick={() => grade(g.id)} className="btn flex-col !gap-0 !py-3" style={{ borderColor: g.color }}>
                <span className="font-semibold" style={{ color: g.color }}>{g.key} · {g.label}</span>
                <span className="text-xs text-mute">{g.sub}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {err && <div className="rounded-md border border-red/40 bg-red-soft p-3 text-sm text-red">{err}</div>}
    </div>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid grid-cols-[6rem_1fr] gap-3"><span className="text-mute">{label}</span><span className="min-w-0 font-medium">{children}</span></div>;
}
