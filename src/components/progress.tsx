"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Bookmark, Check, Flame, RefreshCw, Target, Trash2, TrendingUp, X } from "lucide-react";
import { formatNumber, getLearnerId, postProgress } from "@/lib/client";
import type { Navigate } from "./home-sources";

type ProgressData = {
  stats: { total: number; answered: number; correct: number; accuracy: number; streak: number; today?: number; byKind: Record<string, { total: number; correct: number }> };
  savedWordIds: string[];
  dailyGoal: number;
  recent: { id: number; itemId: string; kind: string; correct: boolean; skipped: boolean; seconds: number; createdAt: string }[];
};

const labels: Record<string, string> = { wordform: "Word Form", rewrite: "Rewrite", bank2011: "2011 Chuyên Anh", vocabulary: "Flashcard" };

export default function Progress({ navigate, savedCount, notify }: { navigate: Navigate; savedCount: number; notify: (text: string) => void }) {
  const [data, setData] = useState<ProgressData | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(false);
    try {
      const response = await fetch("/api/progress", { headers: { "x-learner-id": getLearnerId() }, cache: "no-store" });
      if (!response.ok) throw new Error();
      setData((await response.json()) as ProgressData);
    } catch { setError(true); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchProgress() {
      try {
        const res = await fetch("/api/progress", {
          headers: { "x-learner-id": getLearnerId() },
          cache: "no-store",
        });
        if (!res.ok) throw new Error();
        const json = (await res.json()) as ProgressData;
        if (!cancelled) {
          setData(json);
          setError(false);
        }
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void fetchProgress();
    return () => {
      cancelled = true;
    };
  }, []);

  const changeGoal = async (goal: number) => {
    try { await postProgress({ action: "goal", dailyGoal: goal }); setData((value) => value ? { ...value, dailyGoal: goal } : value); notify(`Đã đặt mục tiêu ${goal} câu mỗi ngày.`); }
    catch { notify("Chưa cập nhật được mục tiêu trên máy chủ."); }
  };
  const reset = async () => {
    try { await postProgress({ action: "reset" }); setConfirmReset(false); await load(); notify("Đã xóa lịch sử luyện tập. Từ đã lưu vẫn được giữ."); }
    catch { notify("Không thể xóa lịch sử lúc này."); }
  };

  return <main className="page-shell view-enter pb-24 pt-32">
    <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between"><div><p className="eyebrow text-[#6f5ce7]">Nhật ký học tập</p><h1 className="mt-3 font-display text-5xl tracking-[-.045em] sm:text-7xl">Tiến độ thật,<br /><span className="italic">không phỏng đoán.</span></h1></div><button className="btn btn-outline self-start" onClick={() => void load()}><RefreshCw size={15} /> Làm mới</button></div>
    {loading ? <div className="card mt-10 h-80 animate-pulse bg-black/[.035]" /> : error ? <div className="card mt-10 p-10 text-center"><TrendingUp className="mx-auto text-black/25" size={36} /><h2 className="mt-4 font-display text-3xl">Chưa đọc được nhật ký trên máy chủ.</h2><p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-black/50">Bạn vẫn có thể học bình thường. Hãy thử tải lại khi kết nối CSDL đã sẵn sàng.</p><button className="btn btn-dark mt-6" onClick={() => void load()}>Thử lại</button></div> : data ? <>
      <section className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[[formatNumber(data.stats.total), "lượt đã ghi", TrendingUp], [`${data.stats.accuracy}%`, "độ chính xác", Check], [formatNumber(data.stats.streak), "ngày liên tiếp", Flame], [formatNumber(savedCount || data.savedWordIds.length), "từ đã lưu", Bookmark]].map(([value, label, Icon]) => { const IconComponent = Icon as typeof Check; return <div className="card p-6" key={String(label)}><IconComponent size={20} className="text-[#6f5ce7]" /><div className="mt-5 font-display text-5xl">{String(value)}</div><div className="mt-2 text-xs font-bold uppercase tracking-[.1em] text-black/40">{String(label)}</div></div>; })}
      </section>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[.8fr_1.2fr]">
        <div className="grid gap-6">
          <section className="card bg-[#171a2c] p-7 text-white"><div className="flex items-center gap-2"><Target className="text-[#dfff68]" size={20} /><h2 className="font-display text-2xl">Mục tiêu hằng ngày</h2></div><div className="mt-6 flex items-end justify-between"><span className="font-display text-5xl">{data.stats.today ?? 0}<span className="text-xl text-white/40"> / {data.dailyGoal}</span></span><select className="rounded-xl border border-white/10 bg-white/10 p-2 text-xs" value={data.dailyGoal} onChange={(event) => void changeGoal(Number(event.target.value))}>{[5, 10, 20, 30, 50].map((goal) => <option className="text-black" key={goal} value={goal}>{goal} câu</option>)}</select></div><div className="mt-5 h-2 rounded-full bg-white/10"><div className="h-full rounded-full bg-[#dfff68]" style={{ width: `${Math.min(100, ((data.stats.today ?? 0) / data.dailyGoal) * 100)}%` }} /></div><p className="mt-4 text-xs leading-6 text-white/45">Tính cả lượt đúng, sai và bỏ qua trong ngày. Chuỗi ngày cho phép ngày gần nhất là hôm nay hoặc hôm qua.</p></section>
          <section className="card p-7"><h2 className="font-display text-2xl">Theo dạng bài</h2><div className="mt-6 grid gap-5">{Object.entries(data.stats.byKind).length ? Object.entries(data.stats.byKind).map(([kind, stat]) => <div key={kind}><div className="flex justify-between text-xs"><span className="font-bold">{labels[kind] ?? kind}</span><span className="text-black/45">{stat.correct}/{stat.total} đúng</span></div><div className="mt-2 h-2 rounded-full bg-black/[.06]"><div className="h-full rounded-full bg-[#8d7ce9]" style={{ width: `${stat.total ? (stat.correct / stat.total) * 100 : 0}%` }} /></div></div>) : <p className="text-sm text-black/45">Hoàn thành câu đầu tiên để mở thống kê.</p>}</div></section>
          <section className="card p-7"><div className="flex items-center justify-between"><h2 className="font-display text-2xl">Từ đã lưu</h2><Bookmark size={19} className="text-[#6f5ce7]" /></div><p className="mt-3 text-sm leading-6 text-black/50">{savedCount || data.savedWordIds.length} mục được giữ trên thiết bị và đồng bộ theo mã học viên.</p><button className="btn btn-outline mt-5" onClick={() => navigate("vocabulary", { savedOnly: "1" })}>Ôn từ đã lưu <ArrowRight size={15} /></button></section>
        </div>
        <section className="card overflow-hidden"><div className="flex items-center justify-between border-b border-black/10 p-6"><div><h2 className="font-display text-2xl">Lượt gần đây</h2><p className="mt-1 text-xs text-black/45">16 lượt mới nhất trên máy chủ</p></div>{data.recent.length > 0 && <button className="icon-btn" onClick={() => setConfirmReset(true)} aria-label="Xóa lịch sử"><Trash2 size={16} /></button>}</div>{data.recent.length ? <div>{data.recent.map((row) => <div key={row.id} className="flex items-center gap-4 border-b border-black/[.06] p-5 last:border-0"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${row.correct ? "bg-[#edfacf] text-[#57731c]" : "bg-[#fff0eb] text-[#ae5555]"}`}>{row.correct ? <Check size={16} /> : <X size={16} />}</span><div className="min-w-0 flex-1"><div className="truncate font-mono text-xs font-bold">{row.itemId}</div><div className="mt-1 text-[11px] text-black/45">{labels[row.kind] ?? row.kind} · {row.skipped ? "Bỏ qua" : row.correct ? "Đúng" : "Chưa đúng"} · {row.seconds}s</div></div><time className="text-[10px] text-black/35">{new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(row.createdAt))}</time></div>)}</div> : <div className="p-12 text-center"><p className="font-display text-2xl">Nhật ký đang trống.</p><button className="btn btn-dark mt-5" onClick={() => navigate("wordform")}>Làm câu đầu tiên <ArrowRight size={15} /></button></div>}</section>
      </div>
    </> : null}
    {confirmReset && <div className="fixed inset-0 z-[70] grid place-items-center bg-[#171a2c]/45 p-5 backdrop-blur-sm"><div className="card answer-enter w-full max-w-md bg-white p-7"><h2 className="font-display text-3xl">Xóa lịch sử luyện tập?</h2><p className="mt-3 text-sm leading-7 text-black/55">Thao tác chỉ xóa các lượt làm bài và thống kê. Từ vựng đã lưu không bị ảnh hưởng.</p><div className="mt-6 flex justify-end gap-3"><button className="btn btn-outline" onClick={() => setConfirmReset(false)}>Giữ lại</button><button className="btn bg-[#b84c4c] text-white" onClick={() => void reset()}>Xóa lịch sử</button></div></div></div>}
  </main>;
}