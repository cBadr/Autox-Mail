"use client";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Play, Pause, StopCircle, Trash2 } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { toast } from "sonner";

export default function CampaignsPage() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["campaigns"],
    queryFn: async () => (await fetch("/api/campaigns")).json(),
    refetchInterval: 5000,
  });
  const act = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: string }) => {
      const r = await fetch(`/api/campaigns/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
      return r.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["campaigns"] }),
  });
  const del = useMutation({
    mutationFn: (id: number) => fetch(`/api/campaigns/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast.success("Deleted"); qc.invalidateQueries({ queryKey: ["campaigns"] }); },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Campaigns</h1>
          <p className="text-muted-foreground">Bulk send jobs.</p>
        </div>
        <Link href="/campaigns/new"><Button><Plus className="mr-2 h-4 w-4" />New Campaign</Button></Link>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="w-40"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.items || []).map((c: any) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="max-w-xs truncate">{c.message?.subject}</TableCell>
                  <TableCell>
                    <Badge variant={c.status === "RUNNING" ? "default" : c.status === "COMPLETED" ? "success" : c.status === "FAILED" ? "destructive" : "secondary"}>
                      {c.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">{c.sentCount}/{c.totalRecipients} (failed: {c.failedCount})</TableCell>
                  <TableCell className="text-xs">{formatDate(c.createdAt)}</TableCell>
                  <TableCell className="space-x-1">
                    {(c.status === "DRAFT" || c.status === "PAUSED" || c.status === "CANCELED") && (
                      <Button size="icon" variant="ghost" onClick={() => act.mutate({ id: c.id, action: c.status === "DRAFT" ? "start" : "resume" })}><Play className="h-4 w-4" /></Button>
                    )}
                    {c.status === "RUNNING" && (
                      <>
                        <Button size="icon" variant="ghost" onClick={() => act.mutate({ id: c.id, action: "pause" })}><Pause className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => act.mutate({ id: c.id, action: "cancel" })}><StopCircle className="h-4 w-4" /></Button>
                      </>
                    )}
                    <Button size="icon" variant="ghost" onClick={() => confirm("Delete?") && del.mutate(c.id)}><Trash2 className="h-4 w-4" /></Button>
                  </TableCell>
                </TableRow>
              ))}
              {(!data?.items || data.items.length === 0) && (
                <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No campaigns yet.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
