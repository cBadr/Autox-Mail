"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Save, Eye, Upload, Trash2, Code, FileText } from "lucide-react";
import { toast } from "sonner";

const MonacoEditor = dynamic(() => import("@monaco-editor/react").then((m) => m.default), { ssr: false });

function ExamplePreset({ label, json, onClick }: { label: string; json: string; onClick: (v: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onClick(json)}
      className="rounded-md border bg-background p-2 text-left hover:bg-accent"
    >
      <div className="mb-1 text-xs font-semibold">{label}</div>
      <pre className="overflow-x-auto text-[10px] leading-relaxed text-muted-foreground">{json}</pre>
    </button>
  );
}

export function MessageEditor({ initial }: { initial?: any }) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name || "");
  const [subject, setSubject] = useState(initial?.subject || "");
  const [html, setHtml] = useState(initial?.html || "<p>Hello {{name}},</p>\n<p>Your content here.</p>");
  const [text, setText] = useState(initial?.text || "");
  const [spintax, setSpintax] = useState(initial?.spintax ?? true);
  const [htmlNoise, setHtmlNoise] = useState(initial?.htmlNoise ?? true);
  const [subjectVariants, setSubjectVariants] = useState<string[]>(Array.isArray(initial?.subjectVariants) ? initial.subjectVariants : []);
  const [variablesJson, setVariablesJson] = useState(initial?.variables ? JSON.stringify(initial.variables, null, 2) : "{}");
  const [attachmentIds, setAttachmentIds] = useState<number[]>(initial?.attachments?.map((a: any) => a.attachmentId) || []);
  const [attachments, setAttachments] = useState<any[]>(initial?.attachments?.map((a: any) => a.attachment) || []);
  const [preview, setPreview] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"html" | "text">("html");
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    let variables: any = {};
    try { variables = JSON.parse(variablesJson || "{}"); } catch { toast.error("Variables JSON invalid"); setSaving(false); return; }
    const payload = { name, subject, html, text, spintax, htmlNoise, subjectVariants, variables, attachmentIds };
    const url = initial?.id ? `/api/messages/${initial.id}` : "/api/messages";
    const method = initial?.id ? "PATCH" : "POST";
    const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    setSaving(false);
    if (!res.ok) return toast.error("Save failed");
    toast.success("Saved");
    router.push("/messages");
  }

  async function doPreview() {
    let variables: any = {};
    try { variables = JSON.parse(variablesJson || "{}"); } catch {}
    const res = await fetch("/api/messages/preview", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ subject, html, text, spintax, htmlNoise, subjectVariants, variables, sample: { email: "sample@example.com", name: "Sample" } }),
    });
    const d = await res.json();
    setPreview(d);
  }

  async function upload(file: File) {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/attachments", { method: "POST", body: fd });
    if (!res.ok) return toast.error("Upload failed");
    const d = await res.json();
    setAttachments((a) => [...a, d.attachment]);
    setAttachmentIds((ids) => [...ids, d.attachment.id]);
    toast.success(`Uploaded ${d.attachment.filename}`);
  }

  function importHtmlFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => setHtml(String(reader.result));
    reader.readAsText(file);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">{initial?.id ? "Edit" : "New"} Message</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={doPreview}><Eye className="mr-2 h-4 w-4" />Preview</Button>
          <Button onClick={save} disabled={saving}><Save className="mr-2 h-4 w-4" />Save</Button>
        </div>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
          <div className="space-y-1"><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Campaign name template" /></div>
          <div className="space-y-1"><Label>Subject (spintax ok: {"{Hi|Hello}"})</Label><Input value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
          <div className="col-span-2 space-y-1">
            <Label>Subject variants (one per line — random pick per recipient)</Label>
            <textarea className="h-20 w-full rounded-md border bg-background p-2 font-mono text-xs"
              value={subjectVariants.join("\n")}
              onChange={(e) => setSubjectVariants(e.target.value.split("\n").map((s) => s.trim()).filter(Boolean))} />
          </div>
          <div className="flex items-center gap-2"><input id="sp" type="checkbox" checked={spintax} onChange={(e) => setSpintax(e.target.checked)} /><Label htmlFor="sp">Spintax enabled</Label></div>
          <div className="flex items-center gap-2"><input id="hn" type="checkbox" checked={htmlNoise} onChange={(e) => setHtmlNoise(e.target.checked)} /><Label htmlFor="hn">HTML noise injection</Label></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-base">Content</CardTitle>
          <div className="flex gap-1">
            <Button size="sm" variant={activeTab === "html" ? "default" : "outline"} onClick={() => setActiveTab("html")}><Code className="mr-1 h-4 w-4" />HTML</Button>
            <Button size="sm" variant={activeTab === "text" ? "default" : "outline"} onClick={() => setActiveTab("text")}><FileText className="mr-1 h-4 w-4" />Plain</Button>
            <label className="ml-2 cursor-pointer">
              <Input type="file" accept=".html,.htm,.txt" className="hidden" onChange={(e) => e.target.files?.[0] && importHtmlFile(e.target.files[0])} />
              <span className="inline-flex h-8 items-center rounded-md border px-3 text-xs hover:bg-accent">Import HTML</span>
            </label>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[480px] overflow-hidden rounded-md border">
            {activeTab === "html" ? (
              <MonacoEditor
                height="100%"
                defaultLanguage="html"
                theme="vs-dark"
                value={html}
                onChange={(v) => setHtml(v || "")}
                options={{ wordWrap: "on", minimap: { enabled: false }, fontSize: 13 }}
              />
            ) : (
              <MonacoEditor
                height="100%"
                defaultLanguage="plaintext"
                theme="vs-dark"
                value={text}
                onChange={(v) => setText(v || "")}
                options={{ wordWrap: "on", minimap: { enabled: false }, fontSize: 13 }}
              />
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Variables / Defaults (JSON)</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <textarea className="h-40 w-full rounded-md border bg-background p-2 font-mono text-xs"
            value={variablesJson}
            onChange={(e) => setVariablesJson(e.target.value)} />
          <div className="rounded-md border bg-muted/40 p-3 text-xs">
            <div className="mb-2 font-semibold">How it works</div>
            <p className="mb-2 text-muted-foreground">
              Values here are used as <strong>defaults</strong> when a recipient has no value for that variable.
              Per-recipient <code className="rounded bg-background px-1">{"{{email}}"}</code> and <code className="rounded bg-background px-1">{"{{name}}"}</code> are auto-injected (name falls back to the local part of the email).
              Use any key you like in the subject or body: <code className="rounded bg-background px-1">{"{{company}}"}</code>, <code className="rounded bg-background px-1">{"{{offer}}"}</code>, etc.
            </p>
            <div className="mb-2 font-semibold">Examples</div>
            <div className="grid gap-2 md:grid-cols-3">
              <ExamplePreset label="Basic" onClick={setVariablesJson} json={`{
  "company": "Acme Inc.",
  "product": "our service",
  "signature": "— The Acme Team"
}`} />
              <ExamplePreset label="Promo / coupon" onClick={setVariablesJson} json={`{
  "offer": "20% OFF",
  "code": "SPRING20",
  "expires": "Dec 31, 2026",
  "cta_url": "https://example.com/promo"
}`} />
              <ExamplePreset label="Follow-up" onClick={setVariablesJson} json={`{
  "sender_name": "Sarah",
  "sender_title": "Account Manager",
  "meeting_link": "https://cal.com/sarah/15min",
  "last_topic": "our previous conversation"
}`} />
            </div>
            <div className="mt-3 font-semibold">Subject/body usage</div>
            <pre className="mt-1 overflow-x-auto rounded bg-background p-2 text-[11px]">{`Subject:  {Hi|Hello} {{name}}, {{offer}} just for you

Body:
<p>Hello {{name}},</p>
<p>We're offering {{offer}} on {{product}} — use code <b>{{code}}</b> before {{expires}}.</p>
<p><a href="{{cta_url}}">Claim your offer</a></p>
<p>{{signature}}</p>`}</pre>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Attachments (max 100 MB each)</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <label className="cursor-pointer">
            <Input type="file" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            <span className="inline-flex items-center rounded-md border px-3 py-2 text-sm hover:bg-accent"><Upload className="mr-2 h-4 w-4" />Upload file</span>
          </label>
          <ul className="space-y-1">
            {attachments.map((a) => (
              <li key={a.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                <span>{a.filename} <span className="text-xs text-muted-foreground">({(a.size / 1024).toFixed(1)} KB)</span></span>
                <Button size="icon" variant="ghost" onClick={() => { setAttachmentIds((ids) => ids.filter((i) => i !== a.id)); setAttachments((x) => x.filter((i) => i.id !== a.id)); }}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {preview && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              Preview
              <Badge variant={preview.spam.score < 3 ? "success" : preview.spam.score < 5 ? "warning" : "destructive"}>
                Spam score: {preview.spam.score}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div><span className="text-xs text-muted-foreground">Subject:</span> <strong>{preview.rendered.subject}</strong></div>
            {preview.spam.reasons.length > 0 && (
              <ul className="text-xs text-muted-foreground">{preview.spam.reasons.map((r: string, i: number) => <li key={i}>• {r}</li>)}</ul>
            )}
            <iframe srcDoc={preview.rendered.html} className="h-[500px] w-full rounded border bg-white" />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
