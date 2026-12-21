"use client";

import { useCallback, useDeferredValue, useEffect, useState } from "react";
import { Bookmark, Check, ChevronLeft, ChevronRight, Layers2, Library, RotateCcw, Search, Shuffle, Volume2, X } from "lucide-react";
import type { VocabularyItem } from "@/lib/types";
import { classNames, formatNumber, postProgress } from "@/lib/client";

type Facets = { sources: Record<string, number>; types: Record<string, number> };
type ListResponse = { items: VocabularyItem[]; total: number; page: number; totalPages: number; facets: Facets };

function speak(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-GB";
  utterance.rate = 0.86;
  window.speechSynthesis.speak(utterance);
}

export default function Vocabulary({
  savedIds,
  onToggleSaved,
  notify,
}: {
  savedIds: Set<string>;
  onToggleSaved: (id: string) => Promise<void>;
  notify: (text: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [source, setSource] = useState("");
  const [page, setPage] = useState(1);
  const [savedOnly, setSavedOnly] = useState(false);
  const [mode, setMode] = useState<"browse" | "flash">("browse");
  const [data, setData] = useState<ListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState<VocabularyItem | null>(null);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    let preset: Record<string, string> = {};
    try {
      preset = JSON.parse(sessionStorage.getItem("ca-preset-vocabulary") ?? "{}") as Record<string, string>;
      sessionStorage.removeItem("ca-preset-vocabulary");
    } catch {
      /* Ignore malformed local presets. */
    }
    const timer = window.setTimeout(() => {
      if (preset.source) setSource(preset.source);
      if (preset.type) setType(preset.type);
      if (preset.savedOnly === "1") setSavedOnly(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const debouncedQuery = useDeferredValue(query);

  const params = useCallback(
    (includePage = true) => {
      const value = new URLSearchParams({ view: "vocabulary" });
      if (debouncedQuery) value.set("q", debouncedQuery);
      if (type) value.set("type", type);
      if (source) value.set("source", source);
      if (includePage) value.set("page", String(page));
      if (savedOnly) value.set("ids", [...savedIds].join(","));
      return value;
    },
    [debouncedQuery, type, source, page, savedOnly, savedIds]
  );

  useEffect(() => {
    if (mode !== "browse") return;
    if (savedOnly && savedIds.size === 0) {
      const timer = window.setTimeout(() => {
        setData(null);
        setLoading(false);
      }, 0);
      return () => window.clearTimeout(timer);
    }
    const controller = new AbortController();
    const startTimer = window.setTimeout(() => setLoading(true), 0);
    fetch(`/api/study?${params().toString()}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return (await response.json()) as ListResponse;
      })
      .then(setData)
      .catch((error: unknown) => {
        if (error instanceof Error && error.name !== "AbortError") {
          notify("Không tải được thư viện. Hãy thử lại.");
        }
      })
      .finally(() => {
        window.clearTimeout(startTimer);
        setLoading(false);
      });
    return () => {
      window.clearTimeout(startTimer);
      controller.abort();
    };
  }, [params, mode, savedOnly, savedIds, notify]);

  const nextFlash = useCallback(async () => {
    setFlipped(false);
    setLoading(true);
    const value = params(false);
    value.set("random", "1");
    if (flash) value.set("exclude", flash.id);
    try {
      const response = await fetch(`/api/study?${value.toString()}`);
      const result = (await response.json()) as { item?: VocabularyItem; error?: string };
      if (!response.ok || !result.item) throw new Error(result.error);
      setFlash(result.item);
    } catch {
      notify("Không còn thẻ phù hợp bộ lọc này.");
    } finally {
      setLoading(false);
    }
  }, [params, flash, notify]);

  useEffect(() => {
    if (mode !== "flash" || flash) return;
    const timer = window.setTimeout(() => {
      void nextFlash();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [mode, flash, nextFlash]);

  useEffect(() => {
    const timer = window.setTimeout(() => setFlash(null), 0);
    return () => window.clearTimeout(timer);
  }, [debouncedQuery, type, source, savedOnly]);

  const facets = data?.facets;
  const totalLabel = savedOnly ? savedIds.size : data?.total ?? 0;
  const activeFilterCount = [type, source, debouncedQuery].filter(Boolean).length;
  const clearFilters = () => {
    setQuery("");
    setType("");
    setSource("");
    setSavedOnly(false);
  };

  const markFlash = async (known: boolean) => {
    if (!flash) return;
    try {
      await postProgress({ action: "attempt", itemId: flash.id, kind: "vocabulary", correct: known, skipped: false });
    } catch {
      /* The learning flow remains available offline. */
    }
    await nextFlash();
  };

  return (
    <main className="page-shell view-enter pb-24 pt-32">
      <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow text-[#6f5ce7]">Thư viện từ vựng</p>
          <h1 className="mt-3 font-display text-5xl tracking-[-.045em] sm:text-7xl">Tra đúng. Nhớ lâu.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-black/55">
            680 Idioms · 639 Phrasal Verbs. Toàn bộ nghĩa và ví dụ đều từ tài liệu gốc.
          </p>
        </div>
        <div className="flex rounded-full border border-black/10 bg-white/60 p-1">
          <button
            onClick={() => setMode("browse")}
            className={classNames("btn min-h-10", mode === "browse" ? "btn-dark" : "text-black/55")}
          >
            <Library size={15} /> Thư viện
          </button>
          <button
            onClick={() => setMode("flash")}
            className={classNames("btn min-h-10", mode === "flash" ? "btn-dark" : "text-black/55")}
          >
            <Layers2 size={15} /> Flashcard
          </button>
        </div>
      </div>

      <section className="card mt-9 p-4 sm:p-5">
        <div className="grid gap-3 lg:grid-cols-[1fr_auto_auto_auto]">
          <label className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-black/35" size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="input pl-11"
              placeholder="Tìm cụm từ, nghĩa hoặc ví dụ — gõ không dấu cũng được"
            />
          </label>
          <select
            className="select"
            value={source}
            onChange={(event) => setSource(event.target.value)}
            aria-label="Nguồn từ vựng"
          >
            <option value="">Tất cả nguồn</option>
            <option value="idiom">680 Idioms</option>
            <option value="phrasal">639 Phrasal Verbs</option>
          </select>
          <button
            className={classNames("btn", savedOnly ? "btn-dark" : "btn-outline")}
            onClick={() => setSavedOnly(!savedOnly)}
          >
            <Bookmark size={15} fill={savedOnly ? "currentColor" : "none"} /> Đã lưu
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-black/[.07] pt-4">
          {[
            { id: "", label: "Tất cả" },
            { id: "Idiom", label: "Idioms" },
            { id: "Phrasal verb", label: "Phrasal verbs" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setType(tab.id)}
              className={classNames(
                "pill border transition-all",
                type === tab.id ? "border-[#171a2c] bg-[#171a2c] text-white" : "border-black/10 bg-transparent text-black/55 hover:bg-white"
              )}
            >
              {tab.label}
              {facets?.types && tab.id ? <span className="opacity-80">{formatNumber(facets.types[tab.id] ?? 0)}</span> : null}
            </button>
          ))}
          <span className="ml-auto text-xs text-black/45">
            {activeFilterCount ? `${activeFilterCount} bộ lọc · ` : ""}
            <strong className="text-black/75">{formatNumber(totalLabel)}</strong> kết quả
          </span>
          {activeFilterCount > 0 && (
            <button onClick={clearFilters} className="icon-btn h-8 w-8" aria-label="Xóa bộ lọc">
              <X size={14} />
            </button>
          )}
        </div>
      </section>

      {mode === "browse" ? (
        <>
          {loading ? (
            <div className="grid gap-4 py-8 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="card h-[310px] animate-pulse bg-black/[.035]" />
              ))}
            </div>
          ) : data?.items.length ? (
            <div className="grid gap-4 py-8 md:grid-cols-2 xl:grid-cols-3">
              {data.items.map((item, index) => (
                <VocabularyCard key={item.id} item={item} index={index} saved={savedIds.has(item.id)} onToggleSaved={onToggleSaved} />
              ))}
            </div>
          ) : (
            <EmptyVocabulary savedOnly={savedOnly} onClear={clearFilters} />
          )}
          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-center gap-4">
              <button
                className="icon-btn"
                disabled={data.page <= 1}
                onClick={() => {
                  setPage((value) => value - 1);
                  window.scrollTo({ top: 300, behavior: "smooth" });
                }}
              >
                <ChevronLeft size={18} />
              </button>
              <span className="text-xs font-bold">
                Trang {data.page} / {data.totalPages}
              </span>
              <button
                className="icon-btn"
                disabled={data.page >= data.totalPages}
                onClick={() => {
                  setPage((value) => value + 1);
                  window.scrollTo({ top: 300, behavior: "smooth" });
                }}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </>
      ) : (
        <section className="mx-auto max-w-3xl py-10">
          {loading && !flash ? (
            <div className="card h-[430px] animate-pulse bg-black/[.035]" />
          ) : flash ? (
            <div className="[perspective:1400px]">
              <button
                className="relative block h-[430px] w-full text-left"
                onClick={() => setFlipped(!flipped)}
                aria-label={flipped ? "Xem mặt trước" : "Xem nghĩa và ví dụ"}
              >
                <div className={classNames("flash-inner relative h-full w-full", flipped && "flipped")}>
                  <div className="flash-face card soft-shadow absolute inset-0 flex flex-col items-center justify-center bg-white p-8 text-center sm:p-14">
                    <span className="pill bg-[#ede9ff] text-[#6651ce]">
                      {flash.type} · {flash.source}
                    </span>
                    <h2 className="mt-8 font-display text-4xl leading-tight sm:text-5xl">{flash.phrase}</h2>
                    <p className="mt-8 text-xs font-bold uppercase tracking-[.14em] text-black/35">Chạm để xem nghĩa & ví dụ</p>
                  </div>
                  <div className="flash-back flash-face flash-meaning soft-shadow absolute inset-0 flex flex-col overflow-y-auto rounded-[26px] p-7 sm:p-11">
                    <span className="flash-section-label">Nghĩa tiếng Việt</span>
                    <h2 className="flash-vietnamese mt-4 font-display">{flash.meaningVi}</h2>
                    <div className="flash-definition mt-6">
                      <span className="flash-section-label">Định nghĩa trong tài liệu</span>
                      <p className="mt-2">{flash.meaning}</p>
                    </div>
                    <div className="flash-example mt-auto pt-6">
                      <span className="flash-section-label">Ví dụ</span>
                      <p className="mt-2 font-display">{flash.example}</p>
                    </div>
                  </div>
                </div>
              </button>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button className="btn btn-outline" onClick={() => setFlipped(!flipped)}>
                  <RotateCcw size={15} /> Lật thẻ
                </button>
                <button className="btn btn-outline" onClick={() => void markFlash(false)}>
                  Học lại
                </button>
                <button className="btn btn-lime" onClick={() => void markFlash(true)}>
                  <Check size={16} /> Đã thuộc
                </button>
                <button className="btn btn-dark" onClick={() => void nextFlash()}>
                  <Shuffle size={15} /> Thẻ khác
                </button>
                <button className="icon-btn" onClick={() => void onToggleSaved(flash.id)}>
                  <Bookmark size={17} fill={savedIds.has(flash.id) ? "currentColor" : "none"} />
                </button>
              </div>
            </div>
          ) : (
            <EmptyVocabulary savedOnly={savedOnly} onClear={clearFilters} />
          )}
        </section>
      )}
    </main>
  );
}

function VocabularyCard({
  item,
  index,
  saved,
  onToggleSaved,
}: {
  item: VocabularyItem;
  index: number;
  saved: boolean;
  onToggleSaved: (id: string) => Promise<void>;
}) {
  return (
    <article
      className="card list-enter group flex min-h-[330px] flex-col p-6 transition-all hover:-translate-y-1 hover:bg-white hover:shadow-[0_20px_50px_rgba(32,33,52,.08)]"
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="pill bg-[#f0eee8] text-black/55">{item.type}</span>
        <div className="flex gap-1">
          <button
            className="icon-btn h-9 w-9 border-transparent bg-transparent"
            onClick={() => speak(`${item.phrase}. ${item.example}`)}
            aria-label={`Nghe ${item.phrase}`}
          >
            <Volume2 size={17} />
          </button>
          <button
            className={classNames("icon-btn h-9 w-9 border-transparent bg-transparent", saved && "text-[#6f5ce7]")}
            onClick={() => void onToggleSaved(item.id)}
            aria-label={saved ? "Bỏ lưu" : "Lưu từ"}
          >
            <Bookmark size={17} fill={saved ? "currentColor" : "none"} />
          </button>
        </div>
      </div>
      <h2 className="mt-5 font-display text-[26px] font-semibold leading-[1.18]">{item.phrase}</h2>
      <p className="mt-3 text-sm font-semibold leading-6 text-[#6550c9]">{item.meaningVi}</p>
      <p className="mt-2 line-clamp-3 text-xs leading-5 text-black/50">{item.meaning}</p>
      <p className="mt-4 border-l-2 border-[#dfff68] pl-3 font-display text-[15px] italic leading-6 text-black/65">{item.example}</p>
      <div className="mt-auto flex items-center justify-between gap-3 pt-5 font-mono text-[10px] uppercase tracking-[.04em] text-black/45">
        <span>{item.source}</span>
        <span>#{item.sourceNumber}</span>
      </div>
    </article>
  );
}

function EmptyVocabulary({ savedOnly, onClear }: { savedOnly: boolean; onClear: () => void }) {
  return (
    <div className="card my-8 px-6 py-20 text-center">
      <Bookmark className="mx-auto text-black/25" size={34} />
      <h2 className="mt-5 font-display text-3xl">{savedOnly ? "Chưa có từ nào được lưu." : "Không tìm thấy cụm phù hợp."}</h2>
      <p className="mt-3 text-sm text-black/50">Thử bỏ bớt bộ lọc hoặc tìm bằng một phần của cụm từ.</p>
      <button className="btn btn-dark mt-6" onClick={onClear}>
        Xóa bộ lọc
      </button>
    </div>
  );
}