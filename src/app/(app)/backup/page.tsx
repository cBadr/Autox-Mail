"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Download, Upload } from "lucide-react";

export default function BackupPage() {
  const [wipe, setWipe] = useState(false);
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    if (!confirm(wipe ? "This will WIPE existing data and import. Continue?" : "Import and merge with existing data?")) return;
    setBusy(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("wipe", String(wipe));
    const r = await fetch("/api/backup/import", { method: "POST", body: fd });
    setBusy(false);
    if (r.ok) toast.success("Backup restored"); else toast.error("Restore failed");
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Backup & Restore</h1>
      <Card>
        <CardHeader><CardTitle>Full export</CardTitle></CardHeader>
        <CardContent>
          <a href="/api/backup/export"><Button><Download className="mr-2 h-4 w-4" />Download full backup (JSON)</Button></a>
          <p className="mt-2 text-sm text-muted-foreground">Includes accounts, contacts, messages, campaigns, audit log, settings. Attachment files live under <code>storage/uploads/</code> and should be backed up separately.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Restore</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={wipe} onChange={(e) => setWipe(e.target.checked)} />Wipe current data before import</label>
          <label className="cursor-pointer">
            <input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            <span className="inline-flex items-center rounded-md border px-3 py-2 text-sm hover:bg-accent"><Upload className="mr-2 h-4 w-4" />{busy ? "Importing..." : "Upload backup file"}</span>
          </label>
        </CardContent>
      </Card>
    </div>
  );
}
