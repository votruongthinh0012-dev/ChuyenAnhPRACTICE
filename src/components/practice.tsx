"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpenCheck, Check, ChevronDown, Clock3, ExternalLink, Lightbulb, ListFilter, RotateCcw, Shuffle, SkipForward, Target, Trophy, X } from "lucide-react";
import type { StudyItem, ViewName } from "@/lib/types";
import { acceptedAnswers, checkTextAnswer, editDistance, normalizeAnswer } from "@/lib/answer";
import { classNames, formatNumber, postProgress } from "@/lib/client";
import { bankCategories } from "@/lib/sources";

type PracticeView = Exclude<ViewName, "vocabulary">;
type Status = "idle" | "correct" | "wrong" | "skipped";
type Facets = { sources: Record<string, number>; categories?: Record<string, number>; topics?: string[] };
type Mistake = { item: StudyItem; input: string };

const config = {
  wordform: { title: "Word Form luyện tập", eyebrow: "4.000 câu gốc + 32 câu biên soạn", description: "Nhìn từ gốc, điền đúng dạng từ. Mỗi lượt rút ngẫu nhiên và mở cách tạo từ sau khi kiểm tra.", sourceLabel: "Nguồn Word Form" },
  rewrite: { title: "Rewrite Sentences", eyebrow: "1.460 câu gốc + 32 câu biên soạn", description: "Viết lại bằng từ khóa và phần mở đầu cho sẵn. Đối chiếu câu hoàn chỉnh, cấu trúc và nghĩa từ khóa khi có.", sourceLabel: "Nguồn Rewrite" },
  bank: { title: "2011 câu Chuyên Anh", eyebrow: "7 dạng bài · 2.011 câu · giải thích đầy đủ", description: "Chọn đúng dạng bài trước khi rút câu. Đoạn đọc, bảng lựa chọn và hướng dẫn được giữ cùng từng câu.", sourceLabel: "Nguồn" },
} as const;

const sourceUrls: Record<string, string> = {
  wordform4000: "https://drive.google.com/file/d/1IvglHP8Mj56MXN9BcKQO8x7NRi1BN8ri/view",
  rewrite1460: "https://drive.google.com/file/d/1fpgkHuhQzXShx53duixbLGUBjzgdSOe2/view",
  bank2011: "https://docs.google.com/document/d/14D1pAxR5xkdv6bhaorzQRTJHUfrYT9Jx/edit",
};

function consumePreset(view: PracticeView): { source: string; category: string } {
  if (typeof window === "undefined") return { source: "", category: "" };
  try {
    const key = `ca-preset-${view}`;
    const raw = sessionStorage.getItem(key);
    if (!raw) return { source: "", category: "" };
    sessionStorage.removeItem(key);
    const parsed = JSON.parse(raw) as Record<string, string>;
    return { source: parsed.source ?? "", category: parsed.category ?? "" };
  } catch {
    return { source: "", category: "" };
  }
}

export default function Practice({ view, notify }: { view: PracticeView; notify: (text: string) => void }) {
  const [source, setSource] = useState("");
  const [category, setCategory] = useState("");
  const [presetReady, setPresetReady] = useState(false);
  const [topic, setTopic] = useState("");
  const [item, setItem] = useState<StudyItem | null>(null);
  const [facets, setFacets] = useState<Facets | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [validation, setValidation] = useState("");
  const [target, setTarget] = useState<number>(() => {
    if (typeof window === "undefined") return 10;
    const savedTarget = Number(window.localStorage.getItem("ca-session-target"));
    return [5, 10, 20].includes(savedTarget) ? savedTarget : 10;
  });
  const [count, setCount] = useState(0);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const [summary, setSummary] = useState(false);
  const [timerOn, setTimerOn] = useState(false);
  const [timeLimit, setTimeLimit] = useState(60);
  const [timeLeft, setTimeLeft] = useState(60);
  const [contextExpanded, setContextExpanded] = useState(false);
  const recentRef = useRef<string[]>([]);
  const startedAtRef = useRef(0);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const skipRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    const preset = consumePreset(view);
    const timer = window.setTimeout(() => {
      if (preset.source) setSource(preset.source);
      if (preset.category) setCategory(preset.category);
      setPresetReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [view]);

  const resetSession = useCallback(() => {
    setCount(0);
    setScore(0);
    setMistakes([]);
    setSummary(false);
    recentRef.current = [];
  }, []);

  const fetchQuestion = useCallback(async (signal?: AbortSignal) => {
    const params = new URLSearchParams({ view, random: "1", exclude: recentRef.current.join(",") });
    if (source) params.set("source", source);
    if (category) params.set("category", category);
    if (topic) params.set("topic", topic);
    const response = await fetch(`/api/study?${params.toString()}`, { cache: "no-store", signal });
    const result = (await response.json()) as { item?: StudyItem; total?: number; facets?: Facets; error?: string };
    if (!response.ok || !result.item) throw new Error(result.error ?? "Không có câu phù hợp.");
    return result as { item: StudyItem; total?: number; facets?: Facets };
  }, [view, source, category, topic]);

  const loadQuestion = useCallback(async () => {
    setLoading(true);
    setStatus("idle");
    setInput("");
    setSelected(null);
    setValidation("");
    setContextExpanded(false);
    try {
      const result = await fetchQuestion();
      setItem(result.item);
      setTotal(result.total ?? 0);
      if (result.facets) setFacets(result.facets);
      recentRef.current = [...recentRef.current.slice(-15), result.item.id];
      startedAtRef.current = Date.now();
      window.setTimeout(() => inputRef.current?.focus(), 80);
    } catch (error) {
      setItem(null);
      notify(error instanceof Error ? error.message : "Không tải được câu hỏi.");
    } finally {
      setLoading(false);
    }
  }, [fetchQuestion, notify]);

  useEffect(() => {
    if (!presetReady) return;
    const controller = new AbortController();
    let active = true;

    fetchQuestion(controller.signal)
      .then((result) => {
        if (!active) return;
        setItem(result.item);
        setTotal(result.total ?? 0);
        if (result.facets) setFacets(result.facets);
        setStatus("idle");
        setInput("");
        setSelected(null);
        setValidation("");
        setContextExpanded(false);
        recentRef.current = [...recentRef.current.slice(-15), result.item.id];
        startedAtRef.current = Date.now();
        window.setTimeout(() => inputRef.current?.focus(), 80);
      })
      .catch((error: unknown) => {
        if (!active || (error instanceof Error && error.name === "AbortError")) return;
        setItem(null);
        notify(error instanceof Error ? error.message : "Không tải được câu hỏi.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [presetReady, fetchQuestion, notify]);

  useEffect(() => {
    window.localStorage.setItem("ca-session-target", String(target));
  }, [target]);

  const record = useCallback(async (correct: boolean, skipped: boolean) => {
    if (!item) return;
    const seconds = startedAtRef.current ? Math.round((Date.now() - startedAtRef.current) / 1000) : 0;
    setCount((value) => value + 1);
    if (correct) setScore((value) => value + 1);
    else setMistakes((value) => [...value, { item, input: input || "—" }]);
    try { await postProgress({ action: "attempt", itemId: item.id, kind: item.kind, correct, skipped, seconds }); }
    catch { notify("Đã ghi trong phiên, nhưng chưa đồng bộ được tiến độ lên CSDL."); }
  }, [item, input, notify]);

  const submit = useCallback(() => {
    if (!item || status !== "idle") return;
    const isMcq = item.mode === "mcq";
    if (isMcq && selected === null) { setValidation("Hãy chọn một phương án trước."); return; }
    if (!isMcq && !input.trim()) { setValidation("Hãy nhập đáp án trước khi kiểm tra."); inputRef.current?.focus(); return; }
    const correct = isMcq ? selected === item.answerIndex : checkTextAnswer(input, item.answer, item.answers);
    setStatus(correct ? "correct" : "wrong");
    setValidation("");
    void record(correct, false);
  }, [item, status, selected, input, record]);

  const skip = useCallback(() => {
    if (!item || status !== "idle") return;
    setStatus("skipped");
    void record(false, true);
  }, [item, status, record]);

  useEffect(() => {
    skipRef.current = skip;
  }, [skip]);

  useEffect(() => {
    if (!timerOn || !item || status !== "idle" || summary) return;
    const interval = window.setInterval(() => {
      setTimeLeft((value) => {
        if (value <= 1) {
          window.clearInterval(interval);
          window.setTimeout(() => skipRef.current(), 0);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerOn, timeLimit, item, status, summary]);

  const next = () => {
    if (count >= target) setSummary(true);
    else void loadQuestion();
  };
  const restart = () => { resetSession(); void loadQuestion(); };
  const retry = () => { setStatus("idle"); setInput(""); setSelected(null); setCount((value) => Math.max(0, value - 1)); setMistakes((value) => value.slice(0, -1)); startedAtRef.current = Date.now(); };
  const isMcq = item?.mode === "mcq";
  const closeAnswer = item && !isMcq && status === "wrong" && input.trim() ? editDistance(normalizeAnswer(input), acceptedAnswers(item.answer, item.answers)[0] ?? "") <= 2 : false;
  const meta = config[view];

  return (
    <main className="page-shell view-enter pb-24 pt-32">
      <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
        <div><p className="eyebrow text-[#6f5ce7]">{meta.eyebrow}</p><h1 className="mt-3 font-display text-5xl tracking-[-.045em] sm:text-7xl">{meta.title}</h1><p className="mt-4 max-w-3xl text-sm leading-7 text-black/55">{meta.description}</p></div>
        <button className="btn btn-dark justify-self-start" onClick={() => void loadQuestion()} disabled={loading}><Shuffle size={16} /> Đổi câu ngẫu nhiên</button>
      </div>

      {view === "bank" && <div className="mt-8 flex gap-2 overflow-x-auto pb-3">
        <button onClick={() => { setCategory(""); setTopic(""); }} className={classNames("pill min-w-max border", !category ? "border-[#171a2c] bg-[#171a2c] text-white" : "border-black/10 bg-white/55")}>Tất cả · 2.011</button>
        {bankCategories.map((entry) => <button key={entry.name} onClick={() => { setCategory(entry.name); setTopic(""); }} className={classNames("pill min-w-max border", category === entry.name ? "border-[#171a2c] bg-[#171a2c] text-white" : "border-black/10 bg-white/55 text-black/60")}>{entry.name} · {entry.count}</button>)}
      </div>}

      <section className="card mt-7 flex flex-wrap items-center gap-3 p-4">
        <ListFilter size={17} className="ml-1 text-black/40" />
        {view !== "bank" && <select className="select" value={source} onChange={(event) => setSource(event.target.value)} aria-label={meta.sourceLabel}><option value="">Tất cả nguồn</option><option value={view === "wordform" ? "wordform4000" : "rewrite1460"}>{view === "wordform" ? "4000 câu Word Form" : "1460 câu Rewrite"}</option><option value="studio">32 câu biên soạn</option></select>}
        <select className="select max-w-[280px]" value={topic} onChange={(event) => setTopic(event.target.value)} aria-label="Chủ đề"><option value="">Tất cả chủ đề</option>{facets?.topics?.map((entry) => <option key={entry} value={entry}>{entry}</option>)}</select>
        <span className="ml-auto text-xs text-black/45"><strong className="text-black/75">{formatNumber(total)}</strong> câu trong bộ lọc</span>
      </section>

      {summary ? <SessionSummary score={score} count={count} mistakes={mistakes} onRestart={restart} /> : (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_290px]">
          <section className={classNames("card soft-shadow overflow-hidden bg-white", status === "wrong" && "shake")}>
            {loading || !item ? <div className="min-h-[510px] animate-pulse p-8"><div className="h-4 w-32 rounded bg-black/[.06]" /><div className="mt-12 h-7 w-3/4 rounded bg-black/[.06]" /><div className="mt-4 h-7 w-1/2 rounded bg-black/[.06]" /><div className="mt-12 h-14 rounded-2xl bg-black/[.05]" /></div> : (
              <div className="p-6 sm:p-9">
                <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2"><span className="pill bg-[#ede9ff] text-[#6651ce]">{item.category ?? item.topic}</span>{item.topic !== item.category && <span className="pill bg-[#f1efe9] text-black/50">{item.topic}</span>}</div><span className="font-mono text-[10px] text-black/35">{item.sourceId} · #{item.sourceNumber}</span></div>
                <div className="mt-8">
                  {item.passageTitle && <p className="mb-3 text-[10px] font-bold uppercase tracking-[.14em] text-[#6f5ce7]">{item.passageTitle}</p>}
                  <h2 className="whitespace-pre-wrap font-display text-[23px] leading-[1.55] sm:text-[28px]">{item.prompt}</h2>
                  {item.base && <div className="mt-5 inline-flex items-center gap-3 rounded-xl bg-[#f2f0e9] px-4 py-3 text-xs"><span className="font-bold text-black/40">TỪ GỐC</span><strong className="font-mono text-sm">{item.base}</strong></div>}
                  {item.keyword && <div className="mt-5 inline-flex items-center gap-3 rounded-xl bg-[#ede9ff] px-4 py-3 text-xs text-[#5d47c9]"><span className="font-bold opacity-80">TỪ KHÓA</span><strong className="font-mono text-sm">{item.keyword}</strong></div>}
                  {item.starter && <p className="mt-5 rounded-2xl border border-dashed border-black/15 bg-[#faf9f5] p-4 font-display text-lg leading-7">{item.starter}</p>}
                </div>

                {item.context && <div className="mt-6 rounded-2xl border border-black/[.08] bg-[#f8f7f2] p-5"><div className={classNames("whitespace-pre-wrap font-display text-[16px] leading-8 text-black/72", !contextExpanded && "max-h-52 overflow-hidden")}>{item.context}</div><button className="mt-3 flex items-center gap-1 text-xs font-bold text-[#6f5ce7]" onClick={() => setContextExpanded(!contextExpanded)}>{contextExpanded ? "Thu gọn đoạn" : "Đọc toàn bộ đoạn"}<ChevronDown size={14} className={contextExpanded ? "rotate-180" : ""} /></button></div>}

                <div className="mt-8">
                  {isMcq ? <div className="grid gap-3">{item.options?.map((option, index) => {
                    const chosen = selected === index;
                    const showCorrect = status !== "idle" && index === item.answerIndex;
                    const showWrong = status === "wrong" && chosen && !showCorrect;
                    return <button key={`${item.id}-${index}`} disabled={status !== "idle"} onClick={() => { setSelected(index); setValidation(""); }} className={classNames("flex min-h-[54px] items-center gap-4 rounded-2xl border p-4 text-left text-sm leading-6 transition-all", showCorrect ? "border-[#729b2b] bg-[#eff9dc]" : showWrong ? "border-[#d78181] bg-[#fff0ee]" : chosen ? "border-[#7c68dc] bg-[#f0ecff]" : "border-black/10 bg-white hover:border-black/30 hover:bg-[#faf9f5]")}><span className={classNames("grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[11px] font-bold", chosen || showCorrect ? "border-current" : "border-black/15 text-black/40")}>{String.fromCharCode(65 + index)}</span><span>{option}</span>{showCorrect && <Check className="ml-auto shrink-0 text-[#567a17]" size={18} />}{showWrong && <X className="ml-auto shrink-0 text-[#b84c4c]" size={18} />}</button>;
                  })}</div> : item.kind === "rewrite" || item.category === "Sentence Transformation" ? <textarea ref={(node) => { inputRef.current = node; }} value={input} disabled={status !== "idle"} onChange={(event) => { setInput(event.target.value); setValidation(""); }} onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key === "Enter") submit(); }} className="input min-h-[120px] resize-y font-display text-lg leading-7" placeholder="Nhập câu hoàn chỉnh… (Ctrl + Enter để kiểm tra)" /> : <input ref={(node) => { inputRef.current = node; }} value={input} disabled={status !== "idle"} onChange={(event) => { setInput(event.target.value); setValidation(""); }} onKeyDown={(event) => { if (event.key === "Enter") submit(); }} className="input font-mono text-lg" autoCapitalize="off" autoComplete="off" spellCheck={false} placeholder="Nhập đáp án…" />}
                  {validation && <p className="mt-3 text-xs font-semibold text-[#b84c4c]">{validation}</p>}
                </div>

                {status === "idle" ? <div className="mt-6 flex flex-wrap gap-3"><button className="btn btn-dark" onClick={submit}>Kiểm tra đáp án <ArrowRight size={16} /></button><button className="btn btn-outline" onClick={skip}><SkipForward size={15} /> Bỏ qua & xem giải</button></div> : <Feedback item={item} status={status} input={input} closeAnswer={closeAnswer} onNext={next} onRetry={retry} isLast={count >= target} />}
              </div>
            )}
          </section>

          <aside className="grid gap-4 lg:sticky lg:top-24">
            <div className="card bg-[#171a2c] p-6 text-white"><div className="flex items-center justify-between"><span className="eyebrow text-white/45">Phiên hiện tại</span><Target size={18} className="text-[#dfff68]" /></div><div className="mt-5 flex items-end gap-2"><span className="font-display text-5xl">{score}</span><span className="pb-1 text-sm text-white/45">đúng / {count} đã làm</span></div><div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#dfff68] transition-all duration-500" style={{ width: `${Math.min(100, (count / target) * 100)}%` }} /></div><div className="mt-3 flex justify-between text-[10px] text-white/45"><span>Mục tiêu {target} câu</span><span>{Math.round((count / target) * 100)}%</span></div><select className="mt-5 w-full rounded-xl border border-white/10 bg-white/10 p-2 text-xs" value={target} onChange={(event) => { setTarget(Number(event.target.value)); setCount(0); setScore(0); setMistakes([]); }}><option className="text-black" value={5}>5 câu / phiên</option><option className="text-black" value={10}>10 câu / phiên</option><option className="text-black" value={20}>20 câu / phiên</option></select></div>
            <div className="card p-5"><div className="flex items-center justify-between"><div className="flex items-center gap-2 text-xs font-bold"><Clock3 size={16} /> Bấm giờ</div><button role="switch" aria-checked={timerOn} onClick={() => { const nextOn = !timerOn; setTimerOn(nextOn); if (nextOn) setTimeLeft(timeLimit); }} className={classNames("relative h-6 w-11 rounded-full transition-colors", timerOn ? "bg-[#6f5ce7]" : "bg-black/15")}><span className={classNames("absolute top-1 h-4 w-4 rounded-full bg-white transition-all", timerOn ? "left-6" : "left-1")} /></button></div>{timerOn && <div className="mt-4"><div className="flex items-end justify-between"><span className={classNames("font-mono text-3xl", timeLeft <= 10 && "text-[#bd4c4c]")}>00:{String(timeLeft).padStart(2, "0")}</span><select className="select min-h-8 py-0" value={timeLimit} onChange={(event) => { const nextLimit = Number(event.target.value); setTimeLimit(nextLimit); setTimeLeft(nextLimit); }}><option value={30}>30 giây</option><option value={60}>60 giây</option><option value={90}>90 giây</option></select></div><div className="mt-3 h-1.5 rounded-full bg-black/[.07]"><div className={classNames("h-full rounded-full transition-all", timeLeft <= 10 ? "bg-[#bd4c4c]" : "bg-[#6f5ce7]")} style={{ width: `${(timeLeft / timeLimit) * 100}%` }} /></div></div>}<p className="mt-3 text-[11px] leading-5 text-black/45">Hết giờ sẽ ghi lượt bỏ qua và mở giải thích, không khóa bài học.</p></div>
            <div className="card p-5"><div className="flex items-center gap-2 text-xs font-bold"><Lightbulb size={16} className="text-[#6f5ce7]" /> Cách chấm</div><p className="mt-3 text-[11px] leading-5 text-black/50">Không phân biệt hoa thường; chuẩn hóa dấu nháy và khoảng trắng. Rewrite chấp nhận các phương án được answer key ghi bằng dấu /.</p></div>
          </aside>
        </div>
      )}
    </main>
  );
}

function Feedback({ item, status, input, closeAnswer, onNext, onRetry, isLast }: { item: StudyItem; status: Status; input: string; closeAnswer: boolean; onNext: () => void; onRetry: () => void; isLast: boolean }) {
  const good = status === "correct";
  return <div className={classNames("answer-enter mt-7 rounded-[22px] border p-5 sm:p-6", good ? "border-[#b9d48a] bg-[#f1f9e4]" : status === "wrong" ? "border-[#ecc1b7] bg-[#fff3ef]" : "border-black/10 bg-[#f5f3ed]")}>
    <div className="flex items-center gap-3"><span className={classNames("grid h-9 w-9 place-items-center rounded-full", good ? "bg-[#dfff68]" : "bg-white")}>{good ? <Check size={19} /> : status === "wrong" ? <X size={18} /> : <BookOpenCheck size={18} />}</span><div><h3 className="font-display text-2xl font-semibold">{good ? "Chính xác." : status === "wrong" ? "Chưa đúng — cùng xem nhé." : "Đã bỏ qua. Đây là phần giải thích."}</h3>{closeAnswer && <p className="mt-1 text-xs text-black/55">Rất gần rồi: kiểm tra chính tả hoặc một dấu gạch nối.</p>}</div></div>
    {status === "wrong" && <div className="mt-4 text-xs text-black/50">Bạn đã nhập: <span className="font-mono line-through">{input || "—"}</span></div>}
    <div className="mt-5 grid gap-4 border-t border-black/10 pt-5">
      <div><p className="eyebrow text-black/40">Đáp án đúng</p><p className="mt-2 whitespace-pre-wrap font-display text-xl font-semibold leading-8">{item.answer}</p></div>
      {item.meaning && <div><p className="eyebrow text-black/40">Nghĩa {item.meaningSource ? `· ${item.meaningSource}` : ""}</p><p className="mt-2 text-sm leading-7">{item.meaning}</p></div>}
      {item.formation && <div><p className="eyebrow text-black/40">Cách tạo từ</p><p className="mt-2 font-mono text-sm">{item.formation}</p></div>}
      <div><p className="eyebrow text-black/40">Giải thích</p><p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-black/68">{item.explanation}</p></div>
      {item.family && <div><p className="eyebrow text-black/40">Họ từ</p><p className="mt-2 text-sm leading-7">{item.family}</p></div>}
      {item.translation && <div><p className="eyebrow text-black/40">Nghĩa câu</p><p className="mt-2 text-sm leading-7">{item.translation}</p></div>}
      {sourceUrls[item.sourceId] && <a href={sourceUrls[item.sourceId]} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold text-black/45 hover:text-black">Đối chiếu tài liệu gốc · câu {item.sourceNumber}<ExternalLink size={12} /></a>}
    </div>
    <div className="mt-6 flex flex-wrap gap-3">{status === "wrong" && <button className="btn btn-outline" onClick={onRetry}><RotateCcw size={15} /> Thử lại câu này</button>}<button className="btn btn-dark" onClick={onNext}>{isLast ? "Xem tổng kết" : "Câu ngẫu nhiên tiếp"}<ArrowRight size={16} /></button></div>
  </div>;
}

function SessionSummary({ score, count, mistakes, onRestart }: { score: number; count: number; mistakes: Mistake[]; onRestart: () => void }) {
  const accuracy = count ? Math.round((score / count) * 100) : 0;
  return <section className="card answer-enter mx-auto mt-8 max-w-5xl overflow-hidden"><div className="bg-[#171a2c] p-8 text-white sm:p-11"><Trophy className="text-[#dfff68]" size={34} /><p className="eyebrow mt-6 text-white/45">Hoàn thành phiên</p><h2 className="mt-3 font-display text-5xl">{score}/{count} câu đúng · {accuracy}%</h2><p className="mt-4 max-w-xl text-sm leading-7 text-white/55">{accuracy >= 80 ? "Nền tảng rất tốt. Hãy đổi bộ lọc hoặc giảm giới hạn giây để tăng độ khó." : "Những câu chưa đúng đã được liệt kê bên dưới. Đọc phần giải thích rồi tạo một phiên mới để kiểm tra lại."}</p><button className="btn btn-lime mt-7" onClick={onRestart}><Shuffle size={16} /> Tạo phiên mới</button></div>{mistakes.length > 0 && <div className="p-6 sm:p-9"><h3 className="font-display text-2xl">Câu cần xem lại</h3><div className="mt-5 grid gap-3">{mistakes.map((mistake, index) => <details key={`${mistake.item.id}-${index}`} className="rounded-2xl border border-black/10 bg-[#faf9f5] p-4"><summary className="cursor-pointer text-sm font-semibold leading-6">{index + 1}. {mistake.item.prompt}</summary><div className="mt-4 border-t border-black/10 pt-4 text-sm leading-7"><p className="text-black/45">Bài làm của bạn: {mistake.input}</p><p className="mt-2 font-semibold">Đáp án: {mistake.item.answer}</p><p className="mt-2 text-black/60">{mistake.item.explanation}</p></div></details>)}</div></div>}</section>;
}