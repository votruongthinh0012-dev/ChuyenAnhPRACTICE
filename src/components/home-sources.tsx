"use client";

import { useEffect, useRef } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Check, FileText, Layers3, Library, MousePointer2, Shuffle } from "lucide-react";
import { bankCategories, sourceDocuments } from "@/lib/sources";
import { formatNumber } from "@/lib/client";

export type Navigate = (route: string, preset?: Record<string, string>) => void;

export function Home({ navigate }: { navigate: Navigate }) {
  const heroRef = useRef<HTMLElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const deck = deckRef.current;
      if (deck) {
        const progress = Math.min(1, Math.max(0, window.scrollY / 720));
        deck.style.transform = `translate3d(0, ${progress * 125}px, 0) scale(${1 - progress * 0.17}) rotate(${progress * 3}deg)`;
        deck.style.opacity = String(1 - progress * 0.45);
      }
      const scene = sceneRef.current;
      if (scene) {
        const rect = scene.getBoundingClientRect();
        const progress = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / (window.innerHeight + rect.height * 0.45)));
        scene.style.setProperty("--scene-progress", String(progress));
        scene.querySelectorAll<HTMLElement>("[data-converge]").forEach((card, index) => {
          const direction = index % 2 === 0 ? -1 : 1;
          const offset = (1 - progress) * direction * Math.min(95, 25 + index * 9);
          card.style.transform = `translate3d(${offset}px, ${(1 - progress) * ((index % 3) * 15)}px, 0) rotate(${(1 - progress) * direction * 2}deg)`;
        });
      }
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, []);

  return (
    <main>
      <section ref={heroRef} className="relative flex min-h-[100svh] items-center overflow-hidden border-b border-black/10 pb-16 pt-32">
        <div className="hero-grid pointer-events-none absolute inset-0" />
        <div className="page-shell relative grid items-center gap-14 lg:grid-cols-[1.02fr_.98fr]">
          <div>
            <div className="hero-enter mb-7 inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/55 px-3 py-2 text-[11px] font-bold uppercase tracking-[.14em]">
              <span className="h-2 w-2 rounded-full bg-[#7b61ff]" /> Bản nhập liệu hoàn chỉnh · 5 nguồn gốc
            </div>
            <h1 className="font-display text-[clamp(3.5rem,7.5vw,7.6rem)] leading-[.88] tracking-[-.055em]">
              <span className="hero-line"><span>Tài liệu đã về</span></span>
              <span className="hero-line"><span className="italic text-[#6f5ce7]">đúng phòng luyện.</span></span>
            </h1>
            <p className="hero-enter mt-7 max-w-xl text-[15px] leading-7 text-black/60 sm:text-base">
              Không còn xem trước rồi bỏ quên trong Drive. Học toàn bộ Idioms, Phrasal Verbs, Word Form và Rewrite — với câu ngẫu nhiên, giải thích sau đáp án và tiến độ được lưu.
            </p>
            <div className="hero-enter mt-8 flex flex-wrap gap-3">
              <button className="btn btn-dark min-h-[52px] px-6" onClick={() => navigate("wordform")}>Rút một câu ngẫu nhiên <Shuffle size={17} /></button>
              <button className="btn btn-outline min-h-[52px] px-6" onClick={() => navigate("sources")}>Mở trung tâm tài liệu <ArrowRight size={17} /></button>
            </div>
            <div className="hero-enter mt-10 grid max-w-xl grid-cols-2 gap-y-5 border-t border-black/10 pt-6 sm:grid-cols-4">
              {[["1.319", "mục từ vựng"], ["4.032", "Word Form"], ["1.492", "Rewrite"], ["2.011", "câu Chuyên Anh"]].map(([value, label]) => (
                <div key={label}><div className="font-display text-2xl font-semibold">{value}</div><div className="mt-1 text-[10px] font-bold uppercase tracking-[.1em] text-black/45">{label}</div></div>
              ))}
            </div>
          </div>

          <div ref={deckRef} className="relative mx-auto h-[570px] w-full max-w-[610px] will-change-transform">
            <div className="absolute inset-x-[5%] top-10 h-[420px] rotate-6 rounded-[34px] border border-black/10 bg-[#aaa0ff]" />
            <div className="absolute inset-x-[2%] top-16 h-[420px] -rotate-3 rounded-[34px] border border-black/10 bg-[#dfff68]" />
            <div className="card soft-shadow absolute inset-x-0 top-4 overflow-hidden bg-white p-7 sm:p-9">
              <div className="flex items-center justify-between"><span className="pill bg-[#ede9ff] text-[#5d47c9]">WORD FORM · RANDOM</span><span className="font-mono text-[10px] text-black/40">WF4000 / 0001</span></div>
              <p className="mt-10 font-display text-[25px] leading-[1.45] sm:text-[30px]">Liskeard and Callington are basically <span className="border-b-2 border-[#8c7fec] text-[#6f5ce7]">_____</span> from here, so it&apos;ll take about the same time to get to either of them.</p>
              <div className="mt-7 flex items-center justify-between rounded-2xl bg-[#f4f2ed] p-4"><span className="text-xs font-bold text-black/45">TỪ GỐC</span><span className="font-mono text-sm font-bold">DISTANT</span></div>
              <div className="mt-5 flex items-center gap-3 text-xs text-black/55"><MousePointer2 size={16} /> Nhập đáp án để mở cách tạo từ và giải thích</div>
            </div>
            <div className="card absolute -bottom-1 right-0 w-[78%] rotate-2 bg-[#171a2c] p-6 text-white shadow-2xl sm:p-7">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.15em] text-[#dfff68]"><Check size={15} /> Sau khi kiểm tra</div>
              <div className="mt-4 font-display text-2xl">equidistant</div>
              <p className="mt-2 text-xs leading-6 text-white/60">DISTANT → equidistant · Đối chiếu loại từ, tiền tố và nghĩa trong ngữ cảnh.</p>
            </div>
            <div className="absolute -left-3 bottom-16 hidden rotate-[-8deg] rounded-2xl border border-black/10 bg-white px-4 py-3 text-xs font-bold shadow-xl sm:block">680 idioms · không còn trong PDF</div>
          </div>
        </div>
        <div className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-[9px] font-bold uppercase tracking-[.2em] text-black/40 md:flex"><ArrowDown size={13} /> Cuộn để mở bản đồ học</div>
      </section>

      <section ref={sceneRef} className="page-shell overflow-hidden py-24">
        <div className="grid gap-10 lg:grid-cols-[.72fr_1.28fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="eyebrow text-[#6f5ce7]">Một tài liệu · bảy cơ chế</p>
            <h2 className="mt-4 font-display text-5xl leading-[1.02] tracking-[-.04em] sm:text-6xl">2011 câu không đi chung một đường.</h2>
            <p className="mt-6 text-sm leading-7 text-black/58">Mỗi dạng giữ đúng đề, đoạn đọc, kiểu nhập liệu và phần giải thích. Kéo trang để các dạng hội tụ về một ngân hàng duy nhất — nhưng vẫn được lọc độc lập khi luyện.</p>
            <button className="btn btn-dark mt-7" onClick={() => navigate("bank")}>Chọn dạng để luyện <ArrowRight size={16} /></button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {bankCategories.map((category, index) => (
              <button data-converge key={category.name} onClick={() => navigate("bank", { category: category.name })} className={`card group p-5 text-left transition-colors hover:bg-white ${index === 6 ? "sm:col-span-2" : ""}`}>
                <div className="flex items-start justify-between gap-4"><span className="font-mono text-[10px] text-black/40">{category.range}</span><span className="pill bg-[#f0eee8]">{formatNumber(category.count)} câu</span></div>
                <h3 className="mt-5 font-display text-[22px] font-semibold group-hover:text-[#6f5ce7]">{category.name}</h3>
                <p className="mt-2 text-xs leading-5 text-black/50">{category.note}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-black/10 bg-[#171a2c] py-20 text-white">
        <div className="page-shell grid gap-10 lg:grid-cols-3">
          {[
            [Library, "01 · Đưa tài liệu vào đúng mục", "Idioms và Phrasal Verbs có thư viện riêng, giữ nhãn nguồn và số thứ tự để tra cứu hoặc ôn đúng lộ trình."],
            [Shuffle, "02 · Rút câu không lặp", "Bộ nhớ phiên loại các câu vừa gặp. Bạn có thể lọc nguồn, dạng bài, chủ đề và đổi câu bất cứ lúc nào."],
            [BookOpen, "03 · Hiểu sau mỗi đáp án", "Không dừng ở đúng/sai: mở answer key, giải thích tiếng Việt, cách tạo từ, cấu trúc và bản dịch khi nguồn có cung cấp."],
          ].map(([Icon, title, text]) => {
            const IconComponent = Icon as typeof Library;
            return <div key={String(title)}><IconComponent className="text-[#dfff68]" size={26} /><h3 className="mt-6 font-display text-2xl">{String(title)}</h3><p className="mt-3 text-sm leading-7 text-white/55">{String(text)}</p></div>;
          })}
        </div>
      </section>
    </main>
  );
}

export function Sources({ navigate }: { navigate: Navigate }) {
  return (
    <main className="page-shell view-enter pb-24 pt-32">
      <div className="grid gap-8 lg:grid-cols-[1fr_.55fr] lg:items-end">
        <div><p className="eyebrow text-[#6f5ce7]">Trung tâm tài liệu</p><h1 className="mt-4 max-w-4xl font-display text-5xl leading-[.98] tracking-[-.045em] sm:text-7xl">Tệp gốc ở Drive.<br /><span className="italic">Bài học ở ngay đây.</span></h1></div>
        <p className="text-sm leading-7 text-black/58">Năm nguồn đã được số hóa và đưa vào đúng module. Số “đã nhập” dưới đây là số mục thực tế có thể tìm, luyện hoặc lật thẻ — không phải con số quảng cáo của tệp.</p>
      </div>
      <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {sourceDocuments.map((source, index) => (
          <article key={source.id} className="card list-enter flex min-h-[390px] flex-col overflow-hidden" style={{ animationDelay: `${index * 55}ms` }}>
            <div className="h-2" style={{ background: source.accent }} />
            <div className="flex flex-1 flex-col p-6">
              <div className="flex items-center justify-between"><span className="pill bg-[#f1efe9]"><FileText size={13} /> {source.kind}</span><span className="font-mono text-[10px] text-black/40">{source.original}</span></div>
              <h2 className="mt-6 font-display text-[25px] font-semibold leading-tight">{source.title}</h2>
              <p className="mt-4 text-xs leading-6 text-black/55">{source.description}</p>
              <div className="mt-auto pt-6">
                <div className="mb-5 flex items-center gap-2 text-xs font-bold"><Check size={16} className="text-[#5e7c00]" /> {formatNumber(source.imported)} mục đã nhập <ArrowRight size={14} /> {source.targetLabel}</div>
                <div className="flex flex-wrap gap-2">
                  <button className="btn btn-dark flex-1" onClick={() => navigate(source.target, source.target === "vocabulary" ? { source: source.id } : source.target === "bank" ? {} : { source: source.id })}>Học ngay <ArrowRight size={15} /></button>
                  <a className="icon-btn" href={source.url} target="_blank" rel="noreferrer" aria-label={`Mở ${source.title} gốc`}><ArrowUpRight size={17} /></a>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
      <div className="mt-10 grid gap-5 rounded-[28px] bg-[#171a2c] p-7 text-white sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
        <div><div className="flex items-center gap-2 text-[#dfff68]"><Layers3 size={20} /><span className="eyebrow">Kiểm tra toàn bộ chuỗi học</span></div><h2 className="mt-4 font-display text-3xl">Chọn nguồn → cấu hình → kiểm tra → giải thích → lưu tiến độ.</h2><p className="mt-3 max-w-3xl text-sm leading-7 text-white/55">Mọi bộ lọc dùng chung dữ liệu đã nhập. Không có nút xem trước giả, không có bộ đếm riêng lệch với nội dung.</p></div>
        <button className="btn btn-lime min-h-[50px]" onClick={() => navigate("vocabulary")}>Mở thư viện 1.319 mục <ArrowRight size={16} /></button>
      </div>
    </main>
  );
}
