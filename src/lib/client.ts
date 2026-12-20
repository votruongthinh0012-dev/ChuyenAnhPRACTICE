"use client";

export function getLearnerId() {
  const key = "ca-studio-learner";
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const id = `learner_${crypto.randomUUID().replaceAll("-", "")}`;
  window.localStorage.setItem(key, id);
  return id;
}

export async function postProgress(body: Record<string, unknown>) {
  const response = await fetch("/api/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, learnerId: getLearnerId() }),
  });
  if (!response.ok) throw new Error("Không thể đồng bộ tiến độ.");
  return response.json() as Promise<Record<string, unknown>>;
}

export function classNames(...values: (string | false | null | undefined)[]) {
  return values.filter(Boolean).join(" ");
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("vi-VN").format(value);
}
