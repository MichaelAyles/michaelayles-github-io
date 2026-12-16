import { useEffect, useRef, useState } from "react";

// Replay of the live GeForce2 widget (GeForceChat.jsx) for after the rig went offline.
//
// A recording of the card's VGA output (replay.mp4) plays with the chat transcript beside it, in sync: the
// recording was made together with the chat events (geforce2llm/interface/host/record_replay.py), and
// replay.json holds each event's time into the video: [t, "q" | "tok" | "end", text]. The transcript is
// rebuilt from the video's current time, so pausing, seeking and looping all keep the text in step.

const mono = "'JetBrains Mono', 'Fira Code', 'SF Mono', monospace";
const BASE = "/media/geforce2-llm/";

function build(events, upto) {
  const entries = [];
  let tokS = null;
  for (const [t, type, text] of events) {
    if (t > upto) break;
    if (type === "q") entries.push({ q: text, a: "", done: false });
    else if (type === "tok" && entries.length) entries[entries.length - 1].a += text;
    else if (type === "end" && entries.length) {
      entries[entries.length - 1].done = true;
      entries[entries.length - 1].stats = text;
      const m = /([\d.]+) tok\/s/.exec(text || "");
      if (m) tokS = parseFloat(m[1]);
    }
  }
  return { entries: entries.slice(-30), tokS };
}

export default function GeForceReplay({ height = 300 }) {
  const [events, setEvents] = useState(null);
  const [state, setState] = useState({ entries: [], tokS: null });
  const videoRef = useRef(null);
  const logRef = useRef(null);

  useEffect(() => {
    fetch(BASE + "replay.json")
      .then((r) => r.json())
      .then((d) => setEvents(d.events))
      .catch(() => setEvents([]));
  }, []);

  // follow the video: rebuild the transcript whenever the number of events up to now changes
  useEffect(() => {
    if (!events) return undefined;
    let raf = 0;
    let shown = -1;
    const tick = () => {
      const v = videoRef.current;
      if (v) {
        const now = v.currentTime;
        let n = 0;
        while (n < events.length && events[n][0] <= now) n++;
        if (n !== shown) {
          shown = n;
          setState(build(events, now));
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [events]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [state]);

  const { entries, tokS } = state;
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
            <strong style={{ color: "var(--text-primary)" }}>geforce2 mx</strong>
            <span style={{ color: "var(--text-dim)" }}>replay{tokS ? ` · ${tokS} tok/s` : ""}</span>
          </div>
          <span style={{ color: "var(--text-dim)" }}>recorded from the live rig, 1080p 30 fps</span>
        </div>

        <div style={{ position: "relative", aspectRatio: "16 / 9", background: "#000" }}>
          <video
            ref={videoRef}
            src={BASE + "replay.mp4"}
            poster={BASE + "replay-poster.jpg"}
            autoPlay
            muted
            loop
            playsInline
            controls
            preload="metadata"
            aria-label="The GeForce2 MX's video memory as it answers the questions shown below: the model's working set, scanned out raw"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }}
          />
        </div>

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
            <div style={{ color: "var(--text-dim)" }}>answers appear here token by token, in step with the video</div>
          )}
          {entries.map((e, i) => (
            <div key={i} style={{ margin: "8px 0" }}>
              <div style={{ color: "var(--accent)" }}>&gt; {e.q}</div>
              <div style={{ color: "var(--text-primary)", whiteSpace: "pre-wrap" }}>
                {e.a}
                {!e.done && <span style={{ color: "#22c55e" }}>▍</span>}
              </div>
              {e.stats && <div style={{ color: "var(--text-dim)", fontSize: "0.7rem" }}>{e.stats}</div>}
            </div>
          ))}
        </div>
      </div>
      <figcaption>
        A recording of the card's VGA output with the chat as it happened. With a memory map and the scenes explained:{" "}
        <a href="/geforce2llm">full screen</a>.
      </figcaption>
    </figure>
  );
}
