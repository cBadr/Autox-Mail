"use client";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

export default function SettingsPage() {
  const { data } = useQuery({ queryKey: ["settings"], queryFn: async () => (await fetch("/api/settings")).json() });
  const [s, setS] = useState<Record<string, string>>({});
  useEffect(() => { if (data?.settings) setS(data.settings); }, [data]);

  async function save() {
    const r = await fetch("/api/settings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(s) });
    if (r.ok) toast.success("Saved"); else toast.error("Failed");
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
      <Card>
        <CardHeader><CardTitle>Global defaults</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label>Contact sync interval (hours)</Label>
            <Input type="number" min="1" value={s.syncIntervalHours || "6"} onChange={(e) => setS({ ...s, syncIntervalHours: e.target.value })} />
            <p className="text-xs text-muted-foreground">How often each account is synced in the background. Default: 6 hours.</p>
          </div>
          <div className="space-y-1"><Label>Default send delay min (ms)</Label><Input value={s.defaultDelayMin || "3000"} onChange={(e) => setS({ ...s, defaultDelayMin: e.target.value })} /></div>
          <div className="space-y-1"><Label>Default send delay max (ms)</Label><Input value={s.defaultDelayMax || "12000"} onChange={(e) => setS({ ...s, defaultDelayMax: e.target.value })} /></div>
          <div className="space-y-1"><Label>Default hourly cap</Label><Input value={s.defaultHourlyCap || "30"} onChange={(e) => setS({ ...s, defaultHourlyCap: e.target.value })} /></div>
          <div className="space-y-1"><Label>Default daily cap</Label><Input value={s.defaultDailyCap || "300"} onChange={(e) => setS({ ...s, defaultDailyCap: e.target.value })} /></div>
        </CardContent>
      </Card>
      <Button onClick={save}>Save settings</Button>
    </div>
  );
}
