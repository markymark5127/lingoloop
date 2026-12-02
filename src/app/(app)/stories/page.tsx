"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client/api";
import { useApiQuery } from "@/lib/client/useApiQuery";
import { StoryList, type StoryItem } from "@/lib/client/schemas";
import { useActivityTimer } from "@/lib/client/useActivityTimer";
import { GenerateButton } from "@/components/GenerateButton";
import { Chip, EmptyState, ErrorBox, Spinner } from "@/components/ui";
import { useT } from "@/lib/i18n/client";


const GENRE_ICON: Record<string, string> = { mystery: "🕵️", "sci-fi": "🚀", travel: "✈️", comedy: "😂", romance: "💘", food: "🌮", everyday: "☕", adventure: "🗺️" };
const GENRES = ["mystery", "sci-fi", "travel", "comedy", "everyday"];

export default function StoriesPage() {
  useActivityTimer("story");
  const router = useRouter();
  const t = useT();
  const [genre, setGenre] = useState<string | null>(null);
  const q = new URLSearchParams({ kind: "story", ...(genre ? { genre } : {}) });
  const { data, error, reload } = useApiQuery(`/api/content?${q}`, () => api(`/api/content?${q}`, StoryList));
  const items = data?.items;

  const continuing = items?.filter((s) => s.progress && !s.progress.completed && (s.progress.position > 0 || s.progress.bookmarked)) ?? [];
  const rest = items?.filter((s) => !continuing.includes(s)) ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-extrabold">{t("Stories")}</h1>
          <p className="text-muted">{t("Narrated, serialized, and picked for your level.")}</p>
        </div>
        <GenerateButton kind="story" genre={genre ?? undefined} label={t("Write me a story")} onReady={(id) => router.push(`/stories/${id}`)} />
      </header>
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        <Chip active={!genre} onClick={() => setGenre(null)}>{t("All")}</Chip>
        {GENRES.map((g) => (
          <Chip key={g} active={genre === g} onClick={() => setGenre(g)}>
            <span className="emoji">{GENRE_ICON[g]}</span> {t(g)}
          </Chip>
        ))}
      </div>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {!items && !error && <Spinner label={t("Loading stories…")} />}
      {items?.length === 0 && <EmptyState emoji="📚" title={t("No stories in this genre yet")}>{t("Generate one written just for you.")}</EmptyState>}

      {continuing.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">{t("Continue reading")}</h2>
          {continuing.map((s) => <StoryCard key={s.id} s={s} />)}
        </section>
      )}
      {rest.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">{t("Recommended for you")}</h2>
          {rest.map((s) => <StoryCard key={s.id} s={s} />)}
        </section>
      )}
    </div>
  );
}

function StoryCard({ s }: { s: StoryItem }) {
  const t = useT();
  const pct = s.progress ? (s.progress.completed ? 100 : Math.round((s.progress.position / s.body.chapters.length) * 100)) : 0;
  return (
    <Link href={`/stories/${s.id}`} className="group flex gap-4 glass rounded-[28px] p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="grid h-20 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#d9d4ff] to-[#ffd6e8] dark:from-[#3b2f7a] dark:to-[#5a1f4f] text-3xl">
        <span className="emoji">{GENRE_ICON[s.genre] ?? "📖"}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted">
          <span className="rounded-full bg-surface-2 px-2 py-0.5">{s.cefr}</span>
          {s.series && s.series_order && <span>{t("Episode {n}", { n: s.series_order })}</span>}
          <span>{t("{n} ch.", { n: s.body.chapters.length })}</span>
          {s.progress?.bookmarked && <span>🔖</span>}
          {s.progress?.completed && <span className="text-success">✓ {t("Read")}</span>}
          {s.source !== "starter" && <span className="text-accent">{t("made for you")}</span>}
        </div>
        <h3 className="mt-1 font-display text-lg font-bold group-hover:text-accent">{s.title}</h3>
        <p className="line-clamp-2 text-sm text-muted">{s.summary}</p>
        {s.recommendation.reasons[0] && <p className="mt-1 text-xs font-medium text-accent-2">🎯 {s.recommendation.reasons[0]}</p>}
        {pct > 0 && pct < 100 && (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
    </Link>
  );
}
