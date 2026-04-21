"use client";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSocket } from "@/lib/socket-client";

type Event = { type: string; at: string; data: any };

export function DashboardLive() {
  const [events, setEvents] = useState<Event[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const s = getSocket();
    s.on("connect", () => setConnected(true));
    s.on("disconnect", () => setConnected(false));
    const push = (type: string) => (data: any) =>
      setEvents((prev) => [{ type, at: new Date().toISOString(), data }, ...prev].slice(0, 40));
    s.on("imap:new-message", push("IMAP new-message"));
    s.on("campaign:send", push("Send"));
    s.on("campaign:bounce", push("Bounce"));
    s.on("account:status", push("Account status"));
    return () => {
      s.off("imap:new-message");
      s.off("campaign:send");
      s.off("campaign:bounce");
      s.off("account:status");
    };
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Live Activity
          <span className={"h-2 w-2 rounded-full " + (connected ? "bg-green-500" : "bg-red-500")} />
        </CardTitle>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">Waiting for events...</p>
        ) : (
          <ul className="max-h-96 space-y-1 overflow-y-auto text-sm">
            {events.map((e, i) => (
              <li key={i} className="flex gap-3 border-b py-1 last:border-0">
                <span className="text-muted-foreground">{new Date(e.at).toLocaleTimeString()}</span>
                <span className="font-medium">{e.type}</span>
                <span className="truncate text-muted-foreground">{JSON.stringify(e.data)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
