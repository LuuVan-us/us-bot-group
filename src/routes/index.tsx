import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { countdownText } from "@/lib/core/format";
import { formatVnDate } from "@/lib/core/dates";
import { COHORTS, PROGRAMS } from "@/lib/core/profile";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "US BOT – Trợ lý học vụ cho sinh viên HCMUS" },
      {
        name: "description",
        content:
          "Hỏi đáp học vụ, thủ tục, dịch vụ từ trang web chính thống của HCMUS, có trích dẫn, nhận biết thông báo bị thay thế và Radar báo trước.",
      },
    ],
  }),
  component: ChatPage,
});

interface Citation {
  n: number;
  title: string;
  url: string;
  posted_at: string | null;
  unit: string | null;
  superseded: boolean;
}
interface AskResult {
  status: "answered" | "not_found" | "refused" | "not_applicable" | "error";
  answer: string;
  citations: Citation[];
  checklist: { title: string; steps: string[]; deadline: string | null } | null;
  superseded_notes: string[];
  trace: { step: string; detail: string }[];
  latency_ms: number;
}
interface Msg {
  id: number;
  role: "user" | "bot";
  text: string;
  result?: AskResult;
}
interface RadarItem {
  id: string;
  title: string;
  url: string;
  summary: string | null;
  deadline: string | null;
  posted_at: string | null;
  unit: string | null;
  replaces_older: boolean;
}

const CHIPS = [
  "Khi nào đăng ký học phần HK2?",
  "hạn đóng hp khi nào v",
  "Làm sao phúc khảo bài thi?",
  "xin giấy xn sv ở đâu",
  "Điều kiện xét tốt nghiệp là gì?",
  "Lịch thi cuối kỳ xem ở đâu?",
];
const PROFILE_KEY = "usbot.profile";

function domainOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Render "[1]" markers as small links to the matching citation. */
function AnswerText({ text, citations }: { text: string; citations: Citation[] }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <p className="whitespace-pre-wrap leading-relaxed">
      {parts.map((p, i) => {
        const m = /^\[(\d+)\]$/.exec(p);
        const c = m ? citations.find((x) => x.n === Number(m[1])) : undefined;
        if (!c) return <span key={i}>{p}</span>;
        return (
          <a
            key={i}
            href={c.url}
            target="_blank"
            rel="noreferrer"
            className="mx-0.5 rounded border border-border bg-background px-1 text-xs font-semibold align-[1px] hover:border-primary"
            title={c.title}
          >
            {c.n}
          </a>
        );
      })}
    </p>
  );
}

function Checklist({ data }: { data: NonNullable<AskResult["checklist"]> }) {
  const [done, setDone] = useState<boolean[]>(() => data.steps.map(() => false));
  return (
    <div className="mt-3 rounded-lg border border-border bg-background p-3">
      <p className="mb-2 text-sm font-semibold">Checklist: {data.title}</p>
      <ul className="space-y-1.5">
        {data.steps.map((s, i) => (
          <li key={i}>
            <label className="flex cursor-pointer items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 flex-none accent-red-600"
                checked={done[i] ?? false}
                onChange={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}
              />
              <span className={done[i] ? "text-muted-foreground line-through" : ""}>{s}</span>
            </label>
          </li>
        ))}
      </ul>
      {data.deadline && (
        <p className="mt-2 text-sm font-semibold text-red-600">
          Hạn chót {formatVnDate(data.deadline)} · {countdownText(data.deadline, new Date())}
        </p>
      )}
    </div>
  );
}

function BotMessage({ r }: { r: AskResult }) {
  return (
    <div>
      <AnswerText text={r.answer} citations={r.citations} />
      {r.superseded_notes.map((n, i) => (
        <div
          key={i}
          className="mt-3 rounded-r-md border-l-4 border-red-600 bg-red-50 px-3 py-2 text-sm text-red-950 dark:bg-red-950/40 dark:text-red-100"
        >
          {n}
        </div>
      ))}
      {r.checklist && <Checklist data={r.checklist} />}
      {r.citations.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {r.citations.map((c) => (
            <a
              key={c.n}
              href={c.url}
              target="_blank"
              rel="noreferrer"
              className={`rounded-md border border-border bg-background px-2 py-1 text-xs hover:border-primary ${c.superseded ? "text-muted-foreground line-through" : ""}`}
              title={c.title}
            >
              [{c.n}] {c.title.length > 48 ? `${c.title.slice(0, 48)}…` : c.title} · {domainOf(c.url)} ·{" "}
              {formatVnDate(c.posted_at)}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function ChatPage() {
  const [khoa, setKhoa] = useState<number>(2024);
  const [ct, setCt] = useState<string>("dai_tra");
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      id: 0,
      role: "bot",
      text: "Chào bạn! Mình trả lời dựa trên trang web chính thống của HCMUS, luôn kèm nguồn và ngày đăng. Hãy chọn khóa và chương trình ở bên phải rồi đặt câu hỏi nhé.",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [radar, setRadar] = useState<RadarItem[] | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const lastResult = [...msgs].reverse().find((m) => m.result)?.result;

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null") as {
        khoa?: number;
        ct?: string;
      } | null;
      if (saved?.khoa) setKhoa(saved.khoa);
      if (saved?.ct) setCt(saved.ct);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({ khoa, ct }));
    } catch {
      /* ignore */
    }
    setRadar(null);
    fetch(`/api/radar?khoa=${khoa}&ct=${ct}`)
      .then((r) => r.json())
      .then((d: { items?: RadarItem[] }) => setRadar(d.items ?? []))
      .catch(() => setRadar([]));
  }, [khoa, ct]);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs]);

  async function ask(q: string) {
    const question = q.trim();
    if (!question || busy) return;
    setInput("");
    setBusy(true);
    setMsgs((m) => [...m, { id: Date.now(), role: "user", text: question }]);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, khoa, ct }),
      });
      const data = (await res.json()) as AskResult & { error?: string };
      setMsgs((m) => [
        ...m,
        data.error
          ? { id: Date.now() + 1, role: "bot", text: data.error }
          : { id: Date.now() + 1, role: "bot", text: data.answer, result: data },
      ]);
    } catch {
      setMsgs((m) => [
        ...m,
        { id: Date.now() + 1, role: "bot", text: "Không kết nối được máy chủ. Bạn thử lại nhé." },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(input);
  }

  return (
    <div className="min-h-screen bg-slate-200 text-slate-950 dark:bg-slate-950 dark:text-slate-50">
      <header className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-3 px-4 pb-3 pt-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">US BOT · Trợ lý học vụ HCMUS</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Trả lời từ nguồn chính thống · nhận biết thông báo bị thay thế · Radar báo trước · checklist thủ tục
          </p>
        </div>
        <Link to="/admin" className="text-sm text-slate-600 underline-offset-4 hover:underline dark:text-slate-400">
          Quản trị
        </Link>
      </header>

      <main className="mx-auto grid max-w-7xl gap-4 px-4 pb-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className="flex h-[78vh] min-h-[520px] flex-col rounded-xl border border-slate-300 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div ref={logRef} className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {msgs.map((m) => (
              <div
                key={m.id}
                className={`max-w-[90%] rounded-xl px-4 py-3 text-[15px] ${
                  m.role === "user"
                    ? "ml-auto bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                    : "bg-slate-100 dark:bg-slate-800"
                }`}
              >
                {m.result ? <BotMessage r={m.result} /> : <p className="whitespace-pre-wrap">{m.text}</p>}
              </div>
            ))}
            {busy && (
              <div className="w-fit rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-500 dark:bg-slate-800">
                Đang tìm trong nguồn chính thống…
              </div>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto px-4 pt-2">
            {CHIPS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => void ask(c)}
                className="min-h-9 flex-none rounded-full border border-slate-300 bg-slate-50 px-3 text-sm hover:border-red-600 dark:border-slate-700 dark:bg-slate-800"
              >
                {c}
              </button>
            ))}
          </div>
          <form onSubmit={onSubmit} className="flex gap-2 p-4">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về học vụ, thủ tục, dịch vụ…"
              aria-label="Câu hỏi"
              maxLength={500}
              className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 text-base outline-none focus:border-red-600 dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              disabled={busy || input.trim().length < 2}
              className="min-h-11 rounded-lg bg-slate-900 px-5 font-semibold text-white disabled:opacity-40 dark:bg-slate-100 dark:text-slate-900"
            >
              Gửi
            </button>
          </form>
        </section>

        <aside className="flex flex-col gap-4">
          <div className="rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-2 text-lg font-semibold">Hồ sơ sinh viên</h2>
            <div className="flex flex-wrap gap-2">
              <select
                aria-label="Khóa"
                value={khoa}
                onChange={(e) => setKhoa(Number(e.target.value))}
                className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2 dark:border-slate-700 dark:bg-slate-800"
              >
                {COHORTS.map((k) => (
                  <option key={k} value={k}>
                    Khóa {k}
                  </option>
                ))}
              </select>
              <select
                aria-label="Chương trình"
                value={ct}
                onChange={(e) => setCt(e.target.value)}
                className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2 dark:border-slate-700 dark:bg-slate-800"
              >
                {PROGRAMS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <p className="mt-2 text-xs text-slate-500">Khoa CNTT. Câu trả lời và Radar được lọc theo hồ sơ này.</p>
          </div>

          <div className="rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-1 text-lg font-semibold">Radar</h2>
            <p className="mb-3 text-xs text-slate-500">
              Thông báo mới liên quan đến bạn. Nhận báo tự động qua bot Telegram của US BOT.
            </p>
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {radar === null && <p className="text-sm text-slate-500">Đang tải…</p>}
              {radar?.length === 0 && <p className="text-sm text-slate-500">Chưa có thông báo mới.</p>}
              {radar?.map((d) => (
                <a
                  key={d.id}
                  href={d.url}
                  target="_blank"
                  rel="noreferrer"
                  className={`block rounded-lg border p-2.5 text-sm hover:border-red-600 ${d.replaces_older ? "border-red-600 bg-red-50 dark:bg-red-950/40" : "border-slate-300 dark:border-slate-700"}`}
                >
                  <b className="block">{d.title}</b>
                  <span className="text-xs text-slate-500">
                    {d.unit} · {formatVnDate(d.posted_at)}
                    {d.replaces_older ? " · thay thế thông báo trước" : ""}
                    {d.deadline ? ` · hạn ${formatVnDate(d.deadline)}` : ""}
                  </span>
                </a>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-2 text-lg font-semibold">Pipeline của câu hỏi gần nhất</h2>
            {lastResult ? (
              <ol className="list-decimal space-y-1.5 pl-5 text-sm">
                {lastResult.trace.map((t, i) => (
                  <li key={i}>
                    <b>{t.step}</b>
                    <p className="text-xs text-slate-500">{t.detail}</p>
                  </li>
                ))}
                <li className="list-none text-xs text-slate-500">Thời gian: {(lastResult.latency_ms / 1000).toFixed(1)} giây</li>
              </ol>
            ) : (
              <p className="text-sm text-slate-500">Chưa có câu hỏi.</p>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
