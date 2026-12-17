import { useEffect, useMemo, useRef, useState } from "react";

// Replay of the live Kevin chat (KevinChat.jsx) for after the board moved on to other projects.
//
// replay.json is one saturated minute recorded from the Kria on 2026-12-17 (kev-gpt blog/x/record_run.py):
// one TCP connection from the wired serving box to the board's daemon with prompts always queued, every
// reply logged at the time it arrived. events: [t, prompt, reply, passes, fabric_ms], where passes is the number of forward passes the
// fabric ran for that reply and fabric_ms is the chip's own cycle counter over the clock (200 MHz).
//
// The widget plays the events back on the recorded clock. The fabric rate is passes / fabric time over the
// last half second of replies; the wall-clock rate is passes per second of recorded time. Both are computed
// in recorded time, so slowing the playback changes how fast the text scrolls and nothing else.

const mono = "'JetBrains Mono', 'Fira Code', 'SF Mono', monospace";
const SRC = "/media/kevin-on-kria/replay.json";
const SPEEDS = [
  { label: "1×", v: 1 },
  { label: "1/20×", v: 0.05 },
];
const SHOWN = 14; // replies kept in the scrolling pane
const HOLD_S = 3; // the readable sample changes every 3 s of recorded time

function upto(ts, t) {
  // number of events with time <= t
  let lo = 0;
  let hi = ts.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (ts[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const fmt = (n) => Math.round(n).toLocaleString("en-GB");

export default function KevinReplay({ height = 330 }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const posRef = useRef(0);

  useEffect(() => {
    fetch(SRC)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setFailed(true));
  }, []);

  const idx = useMemo(() => {
    if (!data) return null;
    const ev = data.events;
    const ts = ev.map((e) => e[0]);
    const cumP = [0];
    const cumF = [0];
    for (const e of ev) {
      cumP.push(cumP[cumP.length - 1] + e[3]);
      cumF.push(cumF[cumF.length - 1] + e[4] / 1000);
    }
    return { ev, ts, cumP, cumF, end: ts[ts.length - 1] };
  }, [data]);

  useEffect(() => {
    if (!idx || !playing) return undefined;
    let raf = 0;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.1); // a hidden tab resumes where it left off
      last = now;
      let p = posRef.current + dt * speed;
      if (p > idx.end + 2) p = 0; // hold the final frame for 2 s, then loop
      posRef.current = p;
      setPos(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [idx, playing, speed]);

  let body = null;
  let fab = null;
  let wall = null;
  let n = 0;
  let sample = null;
  const t = idx ? Math.min(pos, idx.end) : 0;
  if (idx) {
    const { ev, ts, cumP, cumF } = idx;
    n = upto(ts, t);
    const lo = upto(ts, t - 0.5);
    if (n > lo && cumF[n] > cumF[lo]) fab = (cumP[n] - cumP[lo]) / (cumF[n] - cumF[lo]);
    const span = Math.min(t, 1);
    if (span > 0.05) wall = (cumP[n] - cumP[upto(ts, t - 1)]) / span;
    const j = upto(ts, Math.max(Math.floor(t / HOLD_S) * HOLD_S, ts[0])) - 1;
    if (j >= 0 && n > 0) sample = ev[Math.min(j, n - 1)];
    body = ev.slice(Math.max(0, n - SHOWN), n);
  }

  const cell = (value, label, title, colour) => (
    <div title={title} style={{ display: "flex", flexDirection: "column", lineHeight: 1.25, minWidth: 0 }}>
      <strong
        style={{
          color: colour || "var(--text-primary)",
          fontSize: "1rem",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </strong>
      <span style={{ color: "var(--text-dim)", fontSize: "0.66rem" }}>{label}</span>
    </div>
  );

  const btn = (active) => ({
    fontFamily: mono,
    fontSize: "0.72rem",
    color: active ? "var(--text-primary)" : "var(--text-secondary)",
    background: active ? "var(--bg, rgba(127,127,127,0.12))" : "transparent",
    border: "1px solid var(--border)",
    borderRadius: 999,
    padding: "3px 10px",
    cursor: "pointer",
  });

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
              style={{ width: 9, height: 9, borderRadius: "50%", background: "#9ca3af", display: "inline-block" }}
            />
            <strong style={{ color: "var(--text-primary)" }}>kevin on kria</strong>
            <span style={{ color: "var(--text-dim)" }}>
              replay{speed !== 1 ? ", slowed 20×" : ", real time"}
            </span>
          </div>
          <span style={{ color: "var(--text-dim)" }}>recorded from the board, 17 Dec 2026</span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(105px, 1fr))",
            gap: "10px 14px",
            padding: "10px 14px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          {cell(
            fab ? fmt(fab) : "…",
            "fabric tok/s",
            "Forward passes per second of fabric time over the last half second of replies: the chip's own cycle counter at 200 MHz.",
            "#22c55e",
          )}
          {cell(
            wall ? fmt(wall) : "…",
            "wall-clock tok/s",
            "Forward passes per second of real time, as received over wired Ethernet. Lower than the fabric rate because a Python loop on the board's Arm core hands the FPGA one token at a time.",
          )}
          {cell(idx ? fmt(idx.cumP[n]) : "…", "tokens processed", "Forward passes so far: prompt characters in, reply characters out.")}
          {cell(idx ? fmt(n) : "…", "stories", "Replies completed so far.")}
          {cell(idx ? t.toFixed(1) + " s" : "…", "into the recording", "Position in the 62 s recording.")}
        </div>

        <div
          aria-label="Recorded replies from the board, replayed at the times they arrived"
          style={{
            height,
            overflow: "hidden",
            padding: "10px 14px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            gap: 6,
            fontSize: "0.78rem",
            lineHeight: 1.45,
          }}
        >
          {failed && <div style={{ color: "var(--text-dim)" }}>the recording did not load</div>}
          {!failed && !idx && <div style={{ color: "var(--text-dim)" }}>loading the recording…</div>}
          {body &&
            body.map((e, i) => (
              <div key={n - body.length + i} style={{ flexShrink: 0 }}>
                <span style={{ color: "var(--accent)" }}>{e[1]}</span>{" "}
                <span style={{ color: i >= body.length - 2 ? "var(--text-primary)" : "var(--text-secondary)" }}>
                  {e[2]}
                </span>
              </div>
            ))}
        </div>

        <div style={{ padding: "10px 14px", borderTop: "1px solid var(--border)" }}>
          <div style={{ color: "var(--text-dim)", fontSize: "0.66rem", marginBottom: 4 }}>
            one of them, held still so you can read it
          </div>
          <div style={{ fontSize: "0.9rem", lineHeight: 1.5, minHeight: "4.5em" }}>
            {sample && (
              <>
                <span style={{ color: "var(--accent)" }}>{sample[1]}</span>{" "}
                <span style={{ color: "var(--text-primary)" }}>{sample[2]}</span>
              </>
            )}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "8px 14px 10px",
            borderTop: "1px solid var(--border)",
            flexWrap: "wrap",
          }}
        >
          <button type="button" onClick={() => setPlaying((p) => !p)} style={btn(false)} disabled={!idx}>
            {playing ? "pause" : "play"}
          </button>
          {SPEEDS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setSpeed(s.v)}
              aria-pressed={speed === s.v}
              style={btn(speed === s.v)}
            >
              {s.label}
            </button>
          ))}
          <span style={{ color: "var(--text-dim)", fontSize: "0.68rem", marginLeft: "auto" }}>
            the coloured words are the prompt, the rest is what the chip wrote
          </span>
        </div>
      </div>

      <figcaption
        style={{
          fontSize: "0.8rem",
          color: "var(--text-secondary)",
          marginTop: 8,
          textAlign: "center",
        }}
      >
        A recording, not a live connection: one minute of the board answering story prompts back to back on
        17 December 2026, each reply shown at the moment it arrived. 4,597 replies and 526,523 tokens in 62
        seconds, at 19,476 tok/s inside the fabric (forward passes over the chip's own cycle count at 200 MHz)
        and 8,486 tok/s at the wall, where a Python loop on the Arm core hands the FPGA one token at a time.
        Tokens are single characters. The live chat that used to sit here is retired, the board has other jobs
        now.
      </figcaption>
    </figure>
  );
}
