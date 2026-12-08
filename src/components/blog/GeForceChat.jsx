import { useEffect, useRef, useState } from "react";

// Live widget for "an LLM on a GeForce2 MX".
//
// Talks to public_server.py in the geforce2llm repo (interface/host/public_server.py), reached through a
// Cloudflare named tunnel at API. That server is read-only apart from the question queue; the board's own
// capture page (Doom keys, unauthenticated chat POST) is never exposed.
//
//   GET  API/live.jpg?t=<second>   newest frame of the card's VRAM scanout, 960 wide, edge-cacheable per second
//   GET  API/api/events            server-sent events: snapshot, then q / tok / end / info / queue / status
//   POST API/api/ask               {q, name} -> {ok, position, eta_s} or {ok: false, error}
//
// CORS: the server allows this site's origin for /api/*; the frame is a plain <img>.
// When the rig is powered off the tunnel answers with an error, the EventSource fails, and the widget shows
// the offline card and keeps retrying every few seconds.

const mono = "'JetBrains Mono', 'Fira Code', 'SF Mono', monospace";
const API = "https://geforce.mikeayles.com";

const SUGGESTIONS = [
  "What is the capital of France?",
  "Why is the sky blue?",
  "What is a GPU?",
  "Write a haiku about winter.",
];

export default function GeForceChat({ api = API, youtube = null, height = 300 }) {
  const [status, setStatus] = useState("connecting"); // connecting | live | idle | offline
  const [entries, setEntries] = useState([]); // {q, who, a, done, stats} | {info}
  const [queue, setQueue] = useState({ queue: [], next: null });
  const [tokS, setTokS] = useState(null);
  const [frame, setFrame] = useState(null);
  const [frameOk, setFrameOk] = useState(false);
  const [view, setView] = useState("frames");
  const [input, setInput] = useState("");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const logRef = useRef(null);

  // transcript + queue + status over SSE
  useEffect(() => {
    let es = null;
    let retry = null;
    let closed = false;
    const apply = (s) => {
      setStatus(s.model_ok ? "live" : s.video_ok ? "idle" : "offline");
      if (s.tok_s != null) setTokS(s.tok_s);
    };
    const connect = () => {
      if (closed) return;
      es = new EventSource(`${api}/api/events`);
      es.onmessage = (m) => {
        let e;
        try {
          e = JSON.parse(m.data);
        } catch (err) {
          return;
        }
        if (e.type === "snapshot") {
          setEntries(e.state.transcript.slice(-30));
          setQueue({ queue: e.state.queue || [], next: e.state.next });
          apply(e.state);
        } else if (e.type === "q") {
          setEntries((p) => [...p.slice(-29), { q: e.text, who: e.who, a: "", done: false }]);
        } else if (e.type === "tok") {
          setEntries((p) => {
            const n = p.slice();
            for (let i = n.length - 1; i >= 0; i--) {
              if (n[i].q !== undefined) {
                if (!n[i].done) n[i] = { ...n[i], a: n[i].a + e.text };
                break;
              }
            }
            return n;
          });
        } else if (e.type === "end") {
          setEntries((p) => {
            const n = p.slice();
            for (let i = n.length - 1; i >= 0; i--) {
              if (n[i].q !== undefined) {
                n[i] = { ...n[i], done: true, stats: e.text };
                break;
              }
            }
            return n;
          });
          const m = /([\d.]+) tok\/s/.exec(e.text || "");
          if (m) setTokS(parseFloat(m[1]));
        } else if (e.type === "info") {
          setEntries((p) => [...p.slice(-29), { info: e.text }]);
        } else if (e.type === "queue") {
          setQueue({ queue: e.queue || [], next: e.next });
        } else if (e.type === "status") {
          apply(e);
        }
      };
      es.onerror = () => {
        es.close();
        setStatus("offline");
        retry = setTimeout(connect, 8000);
      };
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      if (es) es.close();
    };
  }, [api]);

  // frames: one JPEG a second while visible, backing off when the rig is off
  useEffect(() => {
    if (view !== "frames") return undefined;
    let t = null;
    let stop = false;
    const next = () => {
      if (stop) return;
      if (document.hidden) {
        t = setTimeout(next, 2000);
        return;
      }
      const src = `${api}/live.jpg?t=${Math.floor(Date.now() / 1000)}`;
      const im = new Image();
      im.onload = () => {
        if (stop) return;
        setFrame(src);
        setFrameOk(true);
        t = setTimeout(next, 1000);
      };
      im.onerror = () => {
        if (stop) return;
        setFrameOk(false);
        t = setTimeout(next, 10000);
      };
      im.src = src;
    };
    next();
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [api, view]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries]);

  useEffect(() => {
    try {
      setName(localStorage.getItem("gf2name") || "");
    } catch (e) {
      /* noop */
    }
  }, []);

  const ask = async (text) => {
    const q = (text ?? input).trim();
    if (!q || busy) return;
    setBusy(true);
    try {
      localStorage.setItem("gf2name", name);
    } catch (e) {
      /* noop */
    }
    try {
      const r = await fetch(`${api}/api/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q, name }),
      });
      const j = await r.json();
      if (j.ok) {
        setMsg(`queued at position ${j.position}, roughly ${Math.max(5, j.eta_s)} s until the card gets to it`);
        setInput("");
      } else {
        setMsg(j.error || "not accepted");
      }
    } catch (e) {
      setMsg("couldn't reach the board, it's probably powered off");
    }
    setBusy(false);
  };

  const dot = status === "live" ? "#22c55e" : status === "connecting" ? "#eab308" : "#ef4444";
  const label =
    status === "live"
      ? `live from the GeForce${tokS ? ` · ${tokS} tok/s` : ""}`
      : status === "connecting"
      ? "connecting..."
      : status === "idle"
      ? "card idle, not answering right now"
      : "offline";
  const offline = status === "offline";
  const waiting = (queue.next ? [{ ...queue.next, next: true }] : []).concat(queue.queue || []);

  return (
    <figure style={{ margin: "2rem 0" }}>
      <div
        style={{
          border: "1px solid var(--border)",
          borderRadius: 10,
          background: "var(--surface)",
          overflow: "hidden",
          fontFamily: mono,
        }}
      >
        {/* header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            padding: "10px 14px",
            borderBottom: "1px solid var(--border)",
            fontSize: "0.8rem",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                background: dot,
                boxShadow: `0 0 6px ${dot}`,
                display: "inline-block",
              }}
            />
            <strong style={{ color: "var(--text-primary)" }}>geforce2 mx</strong>
            <span style={{ color: "var(--text-dim)" }}>{label}</span>
          </div>
          {youtube && (
            <div style={{ display: "flex", gap: 6 }}>
              {["frames", "youtube"].map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  style={{
                    fontFamily: mono,
                    fontSize: "0.72rem",
                    padding: "2px 9px",
                    borderRadius: 999,
                    cursor: "pointer",
                    border: `1px solid ${view === v ? "var(--accent)" : "var(--border)"}`,
                    color: view === v ? "var(--accent)" : "var(--text-secondary)",
                    background: "transparent",
                  }}
                >
                  {v === "frames" ? "VRAM, 1 fps" : "video (delayed)"}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* the picture */}
        <div style={{ position: "relative", aspectRatio: "16 / 9", background: "#000" }}>
          {view === "youtube" && youtube ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&mute=1`}
              title="GeForce2 MX live stream"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
            />
          ) : frame && frameOk ? (
            <img
              src={frame}
              alt="The GeForce2 MX's video memory scanned out live: the model's working set"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }}
            />
          ) : (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                padding: 20,
                textAlign: "center",
                color: "#bbb",
                fontSize: "0.85rem",
              }}
            >
              <strong style={{ color: "#eee" }}>
                {status === "connecting" ? "connecting to the board..." : "the GeForce is powered off right now"}
              </strong>
              <span style={{ maxWidth: 420, color: "#999", fontSize: "0.78rem" }}>
                It's a 26 year old graphics card on a hand-soldered carrier on my desk, so it isn't on all the time.
                This reconnects by itself when it comes back.
              </span>
            </div>
          )}
        </div>

        {/* transcript */}
        <div
          ref={logRef}
          style={{
            height,
            overflowY: "auto",
            padding: "10px 14px",
            borderTop: "1px solid var(--border)",
            fontSize: "0.82rem",
            lineHeight: 1.5,
          }}
        >
          {entries.length === 0 && (
            <div style={{ color: "var(--text-dim)" }}>
              {offline ? "no transcript while the board is off" : "answers appear here token by token"}
            </div>
          )}
          {entries.map((e, i) =>
            e.info ? (
              <div key={i} style={{ color: "var(--text-dim)", fontSize: "0.72rem", margin: "4px 0" }}>
                {e.info}
              </div>
            ) : (
              <div key={i} style={{ margin: "8px 0" }}>
                <div style={{ color: "var(--accent)" }}>
                  &gt; {e.q}
                  {e.who && (
                    <span style={{ color: "var(--text-dim)", fontSize: "0.72rem", marginLeft: 6 }}>
                      asked by {e.who}
                    </span>
                  )}
                </div>
                <div style={{ color: "var(--text-primary)", whiteSpace: "pre-wrap" }}>
                  {e.a}
                  {!e.done && <span style={{ color: "#22c55e" }}>▍</span>}
                </div>
                {e.stats && <div style={{ color: "var(--text-dim)", fontSize: "0.7rem" }}>{e.stats}</div>}
              </div>
            )
          )}
        </div>

        {/* queue */}
        <div
          style={{
            padding: "8px 14px",
            borderTop: "1px solid var(--border)",
            fontSize: "0.74rem",
            color: "var(--text-secondary)",
          }}
        >
          {waiting.length === 0 ? (
            <span style={{ color: "var(--text-dim)" }}>
              {offline ? "queue closed" : "nobody waiting: the card is answering its own questions"}
            </span>
          ) : (
            waiting.slice(0, 6).map((w, i) => (
              <div key={i}>
                {w.next ? "next" : `${i + (queue.next ? 0 : 1)}.`} <strong>{w.who}</strong>: {w.q}
              </div>
            ))
          )}
          {waiting.length > 6 && <div>+{waiting.length - 6} more</div>}
        </div>

        {/* ask */}
        <div style={{ padding: "10px 14px", borderTop: "1px solid var(--border)" }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
            style={{ display: "flex", gap: 6, flexWrap: "wrap" }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={160}
              disabled={offline}
              placeholder={offline ? "the board is off" : "ask it something short"}
              style={{
                flex: "1 1 220px",
                fontFamily: mono,
                fontSize: "0.82rem",
                padding: "8px 10px",
                border: "1px solid var(--border)",
                borderRadius: 6,
                background: "var(--background)",
                color: "var(--text-primary)",
              }}
            />
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              disabled={offline}
              placeholder="name (optional)"
              style={{
                flex: "0 1 130px",
                fontFamily: mono,
                fontSize: "0.82rem",
                padding: "8px 10px",
                border: "1px solid var(--border)",
                borderRadius: 6,
                background: "var(--background)",
                color: "var(--text-primary)",
              }}
            />
            <button
              type="submit"
              disabled={offline || busy || !input.trim()}
              style={{
                fontFamily: mono,
                fontSize: "0.82rem",
                padding: "8px 14px",
                border: 0,
                borderRadius: 6,
                cursor: offline ? "not-allowed" : "pointer",
                background: "var(--accent)",
                color: "#fff",
                opacity: offline || busy || !input.trim() ? 0.5 : 1,
              }}
            >
              ask
            </button>
          </form>
          {!offline && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => ask(s)}
                  style={{
                    fontFamily: mono,
                    fontSize: "0.7rem",
                    padding: "3px 8px",
                    border: "1px solid var(--border)",
                    borderRadius: 999,
                    background: "transparent",
                    color: "var(--text-secondary)",
                    cursor: "pointer",
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {msg && <div style={{ marginTop: 6, fontSize: "0.74rem", color: "var(--text-secondary)" }}>{msg}</div>}
        </div>
      </div>
      <figcaption style={{ fontSize: "0.75rem", color: "var(--text-dim)", marginTop: 6, fontFamily: mono }}>
        One question every 45 s per person, 160 characters, queued. Every multiply, sum, exp and argmax runs in the
        card's fixed-function 3D engine; the picture is its VRAM, scanned out raw.
      </figcaption>
    </figure>
  );
}
