export function normalizeAnswer(value: string) {
  return value
    .normalize("NFKC")
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/[.!?;]+$/g, "")
    .replace(/\s+([,;:])/g, "$1");
}

function expandSlash(answer: string): string[] {
  const match = answer.match(/([\w’'-]+)\/([\w’'-]+)/);
  if (!match || match.index === undefined) return [answer];
  const start = match.index;
  const end = start + match[0].length;
  return [answer.slice(0, start) + match[1] + answer.slice(end), answer.slice(0, start) + match[2] + answer.slice(end)];
}

export function acceptedAnswers(answer: string, answers: string[] = []) {
  const seeds = [answer, ...answers].filter(Boolean);
  const expanded = seeds.flatMap((value) => {
    let current = [value];
    for (let index = 0; index < 3; index += 1) current = current.flatMap(expandSlash);
    return current;
  });
  return [...new Set(expanded.map(normalizeAnswer))];
}

export function checkTextAnswer(input: string, answer: string, answers: string[] = []) {
  const normalized = normalizeAnswer(input);
  return Boolean(normalized) && acceptedAnswers(answer, answers).includes(normalized);
}

export function editDistance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const saved = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = saved;
    }
  }
  return row[b.length];
}
