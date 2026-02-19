import { useEffect, useRef } from "react";
import type { LogEntry } from "@/lib/types";

interface Props {
  logs: LogEntry[];
}

const LEVEL_COLOR: Record<LogEntry["level"], string> = {
  info:  "text-slate-400",
  warn:  "text-amber-400",
  error: "text-red-400",
};

export function LogConsole({ logs }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs.length]);

  return (
    <div className="bg-slate-950 rounded-lg p-2.5">
      <p className="text-xs text-slate-600 uppercase tracking-wider mb-1.5 font-medium">
        Activity Log
      </p>
      <div className="h-28 overflow-y-auto log-console space-y-0.5">
        {logs.length === 0 && (
          <p className="text-slate-700 text-xs italic">Waiting for activity...</p>
        )}
        {logs.map((entry, i) => (
          <div key={i} className={`text-xs font-mono leading-relaxed ${LEVEL_COLOR[entry.level]}`}>
            <span className="text-slate-700 mr-1.5 select-none">
              {new Date(entry.timestamp).toLocaleTimeString([], {
                hour:   "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </span>
            <span>{entry.message}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
