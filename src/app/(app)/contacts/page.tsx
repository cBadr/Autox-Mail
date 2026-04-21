"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/utils";
import { Download, Search, Settings2 } from "lucide-react";
import { toast } from "sonner";

const COLUMNS = [
  { key: "name", label: "Name" },
  { key: "email", label: "Email" },
  { key: "domain", label: "Domain" },
  { key: "lastContact", label: "Last contact" },
  { key: "firstSeen", label: "First seen" },
  { key: "totalCount", label: "Message count" },
  { key: "hasReplied", label: "Has replied" },
  { key: "hasBounced", label: "Has bounced" },
  { key: "sourceAccount", label: "Source account(s)" },
  { key: "tags", label: "Tags" },
];

export default function ContactsPage() {
  const [filters, setFilters] = useState<any>({ q: "", domain: "", accountId: "", direction: "", minCount: "", dateFrom: "", dateTo: "" });
  const [page, setPage] = useState(1);
  const [selectedCols, setSelectedCols] = useState<string[]>(["name", "email", "lastContact", "sourceAccount"]);
  const [colsOpen, setColsOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const params = new URLSearchParams({ page: String(page), pageSize: "50" });
  Object.entries(filters).forEach(([k, v]) => v && params.set(k, String(v)));

  const { data, refetch, isFetching } = useQuery({
    queryKey: ["contacts", params.toString()],
    queryFn: async () => (await fetch(`/api/contacts?${params}`)).json(),
  });

  const { data: accounts } = useQuery({
    queryKey: ["accounts-select"],
    queryFn: async () => (await fetch("/api/accounts")).json(),
  });

  async function exportAs(format: "csv" | "txt" | "xlsx") {
    setExporting(true);
    try {
      const res = await fetch("/api/contacts/export", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ format, filters, columns: selectedCols }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Export failed" }));
        toast.error(err.error || "Export failed");
        return;
      }
      const disposition = res.headers.get("content-disposition") || "";
      const match = /filename="([^"]+)"/.exec(disposition);
      const filename = match?.[1] || `contacts.${format}`;
      const blob = await res.blob();
      if (blob.size === 0) { toast.error("No data to export"); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${filename}`);
    } catch (e: any) {
      toast.error(e.message || "Export failed");
    } finally {
      setExporting(false);
    }
  }

  function toggleCol(k: string) {
    setSelectedCols((s) => s.includes(k) ? s.filter((x) => x !== k) : [...s, k]);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Contacts</h1>
          <p className="text-muted-foreground">{data?.total?.toLocaleString() ?? 0} contacts extracted from your mailboxes.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setColsOpen(!colsOpen)}><Settings2 className="mr-2 h-4 w-4" />Columns ({selectedCols.length})</Button>
          <Button variant="outline" disabled={exporting} onClick={() => exportAs("csv")}><Download className="mr-2 h-4 w-4" />CSV</Button>
          <Button variant="outline" disabled={exporting} onClick={() => exportAs("txt")}><Download className="mr-2 h-4 w-4" />TXT</Button>
          <Button variant="outline" disabled={exporting} onClick={() => exportAs("xlsx")}><Download className="mr-2 h-4 w-4" />XLSX</Button>
        </div>
      </div>

      {colsOpen && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Export columns</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-2 md:grid-cols-5">
            {COLUMNS.map((c) => (
              <label key={c.key} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={selectedCols.includes(c.key)} onChange={() => toggleCol(c.key)} />
                {c.label}
              </label>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 md:grid-cols-6">
          <Input placeholder="Search email or name..." value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
          <Input placeholder="Domain" value={filters.domain} onChange={(e) => setFilters({ ...filters, domain: e.target.value })} />
          <select className="h-10 rounded-md border bg-background px-3 text-sm" value={filters.accountId} onChange={(e) => setFilters({ ...filters, accountId: e.target.value })}>
            <option value="">All accounts</option>
            {(accounts?.accounts || []).map((a: any) => <option key={a.id} value={a.id}>{a.email}</option>)}
          </select>
          <select className="h-10 rounded-md border bg-background px-3 text-sm" value={filters.direction} onChange={(e) => setFilters({ ...filters, direction: e.target.value })}>
            <option value="">Any direction</option>
            <option value="IN">Received from</option>
            <option value="OUT">Sent to</option>
          </select>
          <Input placeholder="Min count" type="number" value={filters.minCount} onChange={(e) => setFilters({ ...filters, minCount: e.target.value })} />
          <Button onClick={() => { setPage(1); refetch(); }}><Search className="mr-2 h-4 w-4" />Filter</Button>
          <Input type="date" placeholder="From" value={filters.dateFrom} onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })} />
          <Input type="date" placeholder="To" value={filters.dateTo} onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Last contact</TableHead>
                <TableHead>Count</TableHead>
                <TableHead>Source</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.items || []).map((c: any) => (
                <TableRow key={c.id}>
                  <TableCell>{c.name || "-"}</TableCell>
                  <TableCell className="font-mono text-xs">{c.email}</TableCell>
                  <TableCell className="text-xs">{formatDate(c.lastContact)}</TableCell>
                  <TableCell>{c.totalCount}</TableCell>
                  <TableCell className="text-xs">{[...new Set(c.sources.map((s: any) => s.account?.email).filter(Boolean))].join(", ")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <div className="flex items-center justify-between">
        <div className="text-sm text-muted-foreground">
          Page {page} {isFetching && "(loading...)"}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <Button variant="outline" disabled={!data || data.items.length < data.pageSize} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
