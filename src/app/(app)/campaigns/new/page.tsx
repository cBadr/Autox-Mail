"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

export default function NewCampaignPage() {
  const router = useRouter();
  const { data: msgs } = useQuery({ queryKey: ["messages"], queryFn: async () => (await fetch("/api/messages")).json() });
  const { data: accs } = useQuery({ queryKey: ["accounts"], queryFn: async () => (await fetch("/api/accounts")).json() });

  const [form, setForm] = useState<any>({
    name: "", messageId: "", strategy: "ROUND_ROBIN", singleAccountId: "", accountIds: [] as number[],
    delayMinMs: 3000, delayMaxMs: 12000, batchEnabled: false, batchSize: 50, batchIntervalMs: 3600000, abEnabled: false,
    recipients: { source: "all_contacts", accountId: "", list: [] },
  });
  const [externalText, setExternalText] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    let recipients = form.recipients;
    if (recipients.source === "external") {
      const list = externalText.split(/\r?\n/).map((l) => {
        const [email, name] = l.split(/[,;\t]/).map((x) => x?.trim());
        return email ? { email, name } : null;
      }).filter(Boolean);
      recipients = { source: "external", list };
    }
    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...form, recipients }),
    });
    setSaving(false);
    if (!res.ok) { const e = await res.json(); return toast.error(e.error || "Failed"); }
    toast.success("Campaign created");
    router.push("/campaigns");
  }

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold tracking-tight">New Campaign</h1>
      <Card>
        <CardHeader><CardTitle>Setup</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="space-y-1"><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="space-y-1">
            <Label>Message template</Label>
            <select className="h-10 w-full rounded-md border bg-background px-3" value={form.messageId} onChange={(e) => setForm({ ...form, messageId: e.target.value })}>
              <option value="">-- select --</option>
              {(msgs?.items || []).map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Strategy</Label>
            <select className="h-10 w-full rounded-md border bg-background px-3" value={form.strategy} onChange={(e) => setForm({ ...form, strategy: e.target.value })}>
              <option value="ROUND_ROBIN">Round-robin (all accounts)</option>
              <option value="RANDOM">Random</option>
              <option value="LEAST_USED">Least used</option>
              <option value="SINGLE">Single account</option>
            </select>
          </div>
          {form.strategy === "SINGLE" && (
            <div className="space-y-1">
              <Label>Account</Label>
              <select className="h-10 w-full rounded-md border bg-background px-3" value={form.singleAccountId} onChange={(e) => setForm({ ...form, singleAccountId: e.target.value })}>
                <option value="">-- select --</option>
                {(accs?.accounts || []).map((a: any) => <option key={a.id} value={a.id}>{a.email}</option>)}
              </select>
            </div>
          )}
          <div className="space-y-1"><Label>Delay min (ms)</Label><Input type="number" value={form.delayMinMs} onChange={(e) => setForm({ ...form, delayMinMs: +e.target.value })} /></div>
          <div className="space-y-1"><Label>Delay max (ms)</Label><Input type="number" value={form.delayMaxMs} onChange={(e) => setForm({ ...form, delayMaxMs: +e.target.value })} /></div>
          <div className="flex items-center gap-2"><input id="b" type="checkbox" checked={form.batchEnabled} onChange={(e) => setForm({ ...form, batchEnabled: e.target.checked })} /><Label htmlFor="b">Enable batching</Label></div>
          {form.batchEnabled && (
            <>
              <div className="space-y-1"><Label>Batch size</Label><Input type="number" value={form.batchSize} onChange={(e) => setForm({ ...form, batchSize: +e.target.value })} /></div>
              <div className="space-y-1"><Label>Batch interval (ms)</Label><Input type="number" value={form.batchIntervalMs} onChange={(e) => setForm({ ...form, batchIntervalMs: +e.target.value })} /></div>
            </>
          )}
          <div className="flex items-center gap-2"><input id="ab" type="checkbox" checked={form.abEnabled} onChange={(e) => setForm({ ...form, abEnabled: e.target.checked })} /><Label htmlFor="ab">A/B testing (uses subject variants)</Label></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recipients</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-4">
            {[
              { v: "all_contacts", l: "All contacts" },
              { v: "account", l: "From account" },
              { v: "external", l: "External list" },
            ].map((o) => (
              <label key={o.v} className="flex items-center gap-2 text-sm">
                <input type="radio" name="rs" value={o.v} checked={form.recipients.source === o.v} onChange={() => setForm({ ...form, recipients: { ...form.recipients, source: o.v } })} />
                {o.l}
              </label>
            ))}
          </div>
          {form.recipients.source === "account" && (
            <select className="h-10 w-full rounded-md border bg-background px-3" value={form.recipients.accountId} onChange={(e) => setForm({ ...form, recipients: { ...form.recipients, accountId: e.target.value } })}>
              <option value="">-- select account --</option>
              {(accs?.accounts || []).map((a: any) => <option key={a.id} value={a.id}>{a.email}</option>)}
            </select>
          )}
          {form.recipients.source === "external" && (
            <div className="space-y-1">
              <Label>Paste emails (one per line, optional `,name`)</Label>
              <textarea className="h-40 w-full rounded-md border bg-background p-2 font-mono text-xs" value={externalText} onChange={(e) => setExternalText(e.target.value)} />
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={submit} disabled={saving}>{saving ? "Creating..." : "Create Campaign"}</Button>
      </div>
    </div>
  );
}
