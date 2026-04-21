"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Trash2, RefreshCw, Pencil, RotateCw } from "lucide-react";
import { formatDate } from "@/lib/utils";

export default function AccountsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editAcc, setEditAcc] = useState<any | null>(null);
  const { data } = useQuery({
    queryKey: ["accounts"],
    queryFn: async () => (await fetch("/api/accounts")).json(),
    refetchInterval: 15000,
  });

  const del = useMutation({
    mutationFn: (id: number) => fetch(`/api/accounts/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Account removed");
      qc.invalidateQueries({ queryKey: ["accounts"] });
    },
  });

  const syncNow = useMutation({
    mutationFn: (id: number) => fetch(`/api/accounts/${id}/sync`, { method: "POST" }),
    onSuccess: () => toast.success("Sync queued"),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Email Accounts</h1>
          <p className="text-muted-foreground">IMAP/SMTP accounts. Sync runs on a schedule (see Settings).</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="mr-2 h-4 w-4" /> Add Account</Button>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Label</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Caps (h/d)</TableHead>
                <TableHead>Warmup</TableHead>
                <TableHead>Health</TableHead>
                <TableHead>Contacts</TableHead>
                <TableHead>Last sync</TableHead>
                <TableHead className="w-40">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.accounts || []).map((a: any) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.email}</TableCell>
                  <TableCell>{a.label || "-"}</TableCell>
                  <TableCell>
                    <Badge variant={a.status === "ACTIVE" ? "success" : a.status === "ERROR" ? "destructive" : "secondary"}>
                      {a.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{a.hourlyCap} / {a.dailyCap}</TableCell>
                  <TableCell>{a.warmupEnabled ? "On" : "Off"}</TableCell>
                  <TableCell>
                    <Badge variant={a.healthScore >= 80 ? "success" : a.healthScore >= 50 ? "warning" : "destructive"}>
                      {a.healthScore}
                    </Badge>
                  </TableCell>
                  <TableCell>{a.totalContacts ?? 0}</TableCell>
                  <TableCell className="text-xs">{formatDate(a.lastSyncedAt)}</TableCell>
                  <TableCell className="flex gap-1">
                    <Button variant="ghost" size="icon" title="Sync now" onClick={() => syncNow.mutate(a.id)}>
                      <RotateCw className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title="Edit" onClick={() => setEditAcc(a)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title="Delete" onClick={() => confirm(`Delete ${a.email}?`) && del.mutate(a.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {(!data?.accounts || data.accounts.length === 0) && (
                <TableRow><TableCell colSpan={9} className="h-24 text-center text-muted-foreground">No accounts yet.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      {open && <AddAccountDialog onClose={() => setOpen(false)} />}
      {editAcc && <EditAccountDialog account={editAcc} onClose={() => setEditAcc(null)} />}
    </div>
  );
}

function AddAccountDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<any>({ email: "", password: "", label: "", hourlyCap: 30, dailyCap: 300, warmupEnabled: false });
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const res = await fetch("/api/accounts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(form) });
    setSubmitting(false);
    if (!res.ok) {
      const err = await res.json();
      toast.error(err.error || "Failed");
      return;
    }
    toast.success("Account added and verified");
    qc.invalidateQueries({ queryKey: ["accounts"] });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <Card className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <CardHeader><CardTitle>Add Email Account</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1">
                <Label>Email</Label>
                <Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="col-span-2 space-y-1">
                <Label>App Password</Label>
                <Input type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Label (optional)</Label>
                <Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Hourly cap</Label>
                <Input type="number" value={form.hourlyCap} onChange={(e) => setForm({ ...form, hourlyCap: +e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Daily cap</Label>
                <Input type="number" value={form.dailyCap} onChange={(e) => setForm({ ...form, dailyCap: +e.target.value })} />
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <input id="w" type="checkbox" checked={form.warmupEnabled} onChange={(e) => setForm({ ...form, warmupEnabled: e.target.checked })} />
                <Label htmlFor="w">Enable warm-up</Label>
              </div>
              <details className="col-span-2">
                <summary className="cursor-pointer text-sm text-muted-foreground">Advanced (IMAP/SMTP override)</summary>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Input placeholder="IMAP host" onChange={(e) => setForm({ ...form, imapHost: e.target.value })} />
                  <Input type="number" placeholder="IMAP port" onChange={(e) => setForm({ ...form, imapPort: +e.target.value })} />
                  <Input placeholder="SMTP host" onChange={(e) => setForm({ ...form, smtpHost: e.target.value })} />
                  <Input type="number" placeholder="SMTP port" onChange={(e) => setForm({ ...form, smtpPort: +e.target.value })} />
                </div>
              </details>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button disabled={submitting}>{submitting ? <RefreshCw className="h-4 w-4 animate-spin" /> : "Add"}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function EditAccountDialog({ account, onClose }: { account: any; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<any>({
    label: account.label || "",
    hourlyCap: account.hourlyCap,
    dailyCap: account.dailyCap,
    warmupEnabled: account.warmupEnabled,
    status: account.status,
    skipFolders: (() => { try { return JSON.parse(account.skipFolders || "[]").join(", "); } catch { return "Spam, Junk, Trash"; } })(),
  });
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch(`/api/accounts/${account.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        label: form.label || null,
        hourlyCap: Number(form.hourlyCap),
        dailyCap: Number(form.dailyCap),
        warmupEnabled: form.warmupEnabled,
        status: form.status,
        skipFolders: form.skipFolders.split(",").map((s: string) => s.trim()).filter(Boolean),
      }),
    });
    setSaving(false);
    if (!res.ok) return toast.error("Update failed");
    toast.success("Updated");
    qc.invalidateQueries({ queryKey: ["accounts"] });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <Card className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <CardHeader><CardTitle>Edit — {account.email}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1">
                <Label>Label</Label>
                <Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Hourly cap</Label>
                <Input type="number" value={form.hourlyCap} onChange={(e) => setForm({ ...form, hourlyCap: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Daily cap</Label>
                <Input type="number" value={form.dailyCap} onChange={(e) => setForm({ ...form, dailyCap: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <select className="h-10 w-full rounded-md border bg-background px-3" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="ACTIVE">Active</option>
                  <option value="PAUSED">Paused</option>
                  <option value="WARMING_UP">Warming up</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input id="we" type="checkbox" checked={form.warmupEnabled} onChange={(e) => setForm({ ...form, warmupEnabled: e.target.checked })} />
                <Label htmlFor="we">Warm-up enabled</Label>
              </div>
              <div className="col-span-2 space-y-1">
                <Label>Skip folders (comma-separated)</Label>
                <Input value={form.skipFolders} onChange={(e) => setForm({ ...form, skipFolders: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
