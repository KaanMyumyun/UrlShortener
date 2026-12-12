import { useEffect, useState } from "react";
import { probeApi } from "../api/Urlapi";
import "./ServerStatus.css";

type Phase = "checking" | "ready" | "waking" | "unreachable";
type ServerState = { phase: Phase; since: number };

const delays = [2000, 5000, 10_000, 20_000];

function useServerStatus() {
  const [state, setState] = useState<ServerState>({ phase: "checking", since: 0 });

  useEffect(() => {
    const controller = new AbortController();
    let attempt = 0;
    let slowTimer: number | undefined;
    let retryTimer: number | undefined;
    const started = Date.now();

    const run = () => {
      window.clearTimeout(slowTimer);
      slowTimer = window.setTimeout(() => setState({ phase: "waking", since: started }), 1500);
      probeApi(controller.signal)
        .then(() => {
          window.clearTimeout(slowTimer);
          setState({ phase: "ready", since: started });
        })
        .catch(() => {
          window.clearTimeout(slowTimer);
          if (controller.signal.aborted) return;
          const delay = delays[Math.min(attempt, delays.length - 1)] ?? 20_000;
          attempt++;
          setState({ phase: attempt > 3 ? "unreachable" : "waking", since: started });
          retryTimer = window.setTimeout(run, delay);
        });
    };
    run();
    return () => {
      controller.abort();
      window.clearTimeout(slowTimer);
      window.clearTimeout(retryTimer);
    };
  }, []);

  return state;
}

function useElapsedSeconds(since: number, active: boolean) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - since) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [since, active]);
  return active ? seconds : 0;
}

const dotColors: Record<Phase, string> = {
  checking: "rgba(255, 255, 255, 0.6)",
  waking: "#f59e0b",
  ready: "#10b981",
  unreachable: "#ef4444",
};

export default function ServerStatus() {
  const { phase, since } = useServerStatus();
  const elapsed = useElapsedSeconds(since, phase === "waking");
  const text =
    phase === "ready"
      ? "Server ready"
      : phase === "unreachable"
        ? "Server can't be reached"
        : phase === "waking"
          ? `Server waking up… ${elapsed} s`
          : "Checking the server…";

  return (
    <p
      role="status"
      aria-live="polite"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        minHeight: "32px",
        margin: "24px 0 0",
        padding: "0 14px",
        borderRadius: "8px",
        background: "rgba(0, 0, 0, 0.25)",
        color: "white",
        fontSize: "15px",
        fontWeight: "600",
      }}
    >
      <span
        aria-hidden="true"
        className={phase === "waking" ? "server-dot server-dot--waking" : "server-dot"}
        style={{ background: dotColors[phase] }}
      />
      {text}
    </p>
  );
}
