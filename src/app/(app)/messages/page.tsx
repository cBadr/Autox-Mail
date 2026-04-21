"use client";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Edit } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { toast } from "sonner";

export default function MessagesPage() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["messages"], queryFn: async () => (await fetch("/api/messages")).json() });
  const del = useMutation({
    mutationFn: (id: number) => fetch(`/api/messages/${id}`, { method: "DELETE" }),
    onSuccess: () => { toast.success("Deleted"); qc.invalidateQueries({ queryKey: ["messages"] }); },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Messages</h1>
          <p className="text-muted-foreground">Your saved email templates and drafts.</p>
        </div>
        <Link href="/messages/new"><Button><Plus className="mr-2 h-4 w-4" />New Message</Button></Link>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Spam Score</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="w-24"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.items || []).map((m: any) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.name}</TableCell>
                  <TableCell className="max-w-xs truncate">{m.subject}</TableCell>
                  <TableCell>
                    <Badge variant={m.spamScore < 3 ? "success" : m.spamScore < 5 ? "warning" : "destructive"}>
                      {m.spamScore ?? 0}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">{formatDate(m.updatedAt)}</TableCell>
                  <TableCell className="space-x-1">
                    <Link href={`/messages/${m.id}`}><Button size="icon" variant="ghost"><Edit className="h-4 w-4" /></Button></Link>
                    <Button size="icon" variant="ghost" onClick={() => confirm("Delete?") && del.mutate(m.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {(!data?.items || data.items.length === 0) && (
                <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No messages yet.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
