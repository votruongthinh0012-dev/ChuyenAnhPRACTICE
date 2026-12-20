import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chuyên Anh Studio — Tài liệu về đúng phòng luyện",
  description: "1.319 mục từ vựng, 4.032 Word Form, 1.492 Rewrite và 2.011 câu Chuyên Anh có giải thích, rút ngẫu nhiên, flashcard và theo dõi tiến độ.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
