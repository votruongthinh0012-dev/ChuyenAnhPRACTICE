"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Check, Menu, X } from "lucide-react";
import { getLearnerId, postProgress, classNames } from "@/lib/client";
import { Home, Sources, type Navigate } from "./home-sources";
import Vocabulary from "./vocabulary";
import Practice from "./practice";
import Progress from "./progress";

const routes = new Set(["home", "sources", "vocabulary", "wordform", "rewrite", "bank", "progress"]);
const navigation = [
  ["sources", "Tài liệu"], ["vocabulary", "Từ vựng"], ["wordform", "Word Form"], ["rewrite", "Rewrite"], ["bank", "2011 câu"], ["progress", "Tiến độ"],
] as const;

function routeFromHash() {
  const route = window.location.hash.replace(/^#\/?/, "") || "home";
  return routes.has(route) ? route : "home";
}

export default function Studio() {
  const [route, setRoute] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3800);
  }, []);

  useEffect(() => {
    const update = () => {
      setRoute(routeFromHash());
      setMenuOpen(false);
      window.scrollTo({ top: 0, behavior: "auto" });
    };
    const timer = window.setTimeout(update, 0);
    window.addEventListener("hashchange", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", update);
    };
  }, []);

  useEffect(() => {
    let local = new Set<string>();
    try {
      const stored = JSON.parse(localStorage.getItem("ca-saved-words") ?? "[]") as string[];
      local = new Set(stored.filter((id) => !id.startsWith("colloc-")));
    } catch { /* Start with an empty local set. */ }
    let cancelled = false;

    fetch("/api/progress", { headers: { "x-learner-id": getLearnerId() } })
      .then((response) =>
        response.ok
          ? (response.json() as Promise<{ savedWordIds: string[] }>)
          : Promise.reject()
      )
      .then((data) => {
        if (cancelled) return;
        setSavedIds(
          new Set([
            ...local,
            ...data.savedWordIds.filter((id) => !id.startsWith("colloc-")),
          ])
        );
      })
      .catch(() => {
        /* Local bookmarks remain available without the database. */
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => { localStorage.setItem("ca-saved-words", JSON.stringify([...savedIds])); }, [savedIds]);

  const navigate: Navigate = useCallback((nextRoute, preset) => {
    if (preset) sessionStorage.setItem(`ca-preset-${nextRoute}`, JSON.stringify(preset));
    setMenuOpen(false);
    if (routeFromHash() === nextRoute) { setRoute(nextRoute); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else window.location.hash = `/${nextRoute}`;
  }, []);

  const toggleSaved = useCallback(async (id: string) => {
    const wasSaved = savedIds.has(id);
    setSavedIds((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
    try { await postProgress({ action: "toggleWord", wordId: id }); notify(wasSaved ? "Đã bỏ từ khỏi danh sách lưu." : "Đã lưu từ để ôn lại."); }
    catch { notify(wasSaved ? "Đã bỏ lưu trên thiết bị; chưa đồng bộ máy chủ." : "Đã lưu trên thiết bị; chưa đồng bộ máy chủ."); }
  }, [savedIds, notify]);

  return <div>
    <header className="fixed inset-x-0 top-0 z-50 border-b border-black/[.08] bg-[#f5f3ed]/88 backdrop-blur-xl">
      <div className="page-shell flex h-[76px] items-center gap-5">
        <button onClick={() => navigate("home")} className="flex shrink-0 items-center gap-3 text-left" aria-label="Chuyên Anh Studio — Trang chủ"><span className="grid h-10 w-10 place-items-center rounded-full bg-[#171a2c] font-display text-lg italic text-[#dfff68]">ca</span><span className="hidden sm:block"><span className="block font-display text-lg font-semibold leading-none">Chuyên Anh</span><span className="mt-1 block text-[8px] font-bold uppercase tracking-[.24em] text-black/45">Study studio</span></span></button>
        <nav className="ml-auto hidden items-center gap-1 xl:flex">{navigation.map(([id, label]) => <button key={id} onClick={() => navigate(id)} className={classNames("rounded-full px-3 py-2 text-[12px] font-bold transition-colors", route === id ? "bg-[#171a2c] text-white" : "text-black/55 hover:bg-black/[.05] hover:text-black")}>{label}</button>)}</nav>
        <button className="btn btn-lime ml-auto hidden min-h-10 text-xs md:inline-flex xl:ml-0" onClick={() => navigate("wordform")}>Luyện ngay <ArrowRight size={14} /></button>
        <button className="icon-btn ml-auto xl:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label="Mở điều hướng">{menuOpen ? <X size={19} /> : <Menu size={19} />}</button>
      </div>
      {menuOpen && <nav className="view-enter border-t border-black/[.07] bg-[#f5f3ed] p-4 xl:hidden"><div className="page-shell grid gap-1 sm:grid-cols-2">{navigation.map(([id, label]) => <button key={id} onClick={() => navigate(id)} className={classNames("rounded-2xl p-4 text-left text-sm font-bold", route === id ? "bg-[#171a2c] text-white" : "bg-white/55")}>{label}</button>)}</div></nav>}
    </header>

    <div key={route}>
      {route === "home" && <Home navigate={navigate} />}
      {route === "sources" && <Sources navigate={navigate} />}
      {route === "vocabulary" && <Vocabulary savedIds={savedIds} onToggleSaved={toggleSaved} notify={notify} />}
      {route === "wordform" && <Practice view="wordform" notify={notify} />}
      {route === "rewrite" && <Practice view="rewrite" notify={notify} />}
      {route === "bank" && <Practice view="bank" notify={notify} />}
      {route === "progress" && <Progress navigate={navigate} savedCount={savedIds.size} notify={notify} />}
    </div>

    <footer className="border-t border-black/10 bg-[#efede6]">
      <div className="page-shell flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><BookOpen size={20} /><div><p className="font-display text-lg font-semibold">Chuyên Anh Studio</p><p className="mt-1 text-[10px] text-black/45">Hiểu từng câu · giữ vững điểm số</p></div></div><div className="flex flex-wrap gap-x-5 gap-y-2 text-[11px] font-bold text-black/45"><button onClick={() => navigate("sources")}>Nguồn tài liệu</button><button onClick={() => navigate("vocabulary")}>Thư viện</button><button onClick={() => navigate("progress")}>Nhật ký học</button></div><p className="text-[10px] text-black/35">Dữ liệu gốc · Chuyên Anh Tutorials</p></div>
    </footer>

    {toast && <div role="status" className="answer-enter fixed bottom-5 left-1/2 z-[80] flex w-[min(92vw,520px)] -translate-x-1/2 items-center gap-3 rounded-2xl bg-[#171a2c] px-5 py-4 text-xs font-semibold leading-5 text-white shadow-2xl"><Check size={17} className="shrink-0 text-[#dfff68]" />{toast}<button className="ml-auto text-white/45" onClick={() => setToast("")} aria-label="Đóng thông báo"><X size={15} /></button></div>}
  </div>;
}