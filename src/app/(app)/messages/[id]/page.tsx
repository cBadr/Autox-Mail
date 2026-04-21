"use client";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { MessageEditor } from "../message-editor";

export default function EditMessagePage() {
  const params = useParams<{ id: string }>();
  const { data, isLoading } = useQuery({
    queryKey: ["message", params.id],
    queryFn: async () => (await fetch(`/api/messages/${params.id}`)).json(),
  });
  if (isLoading) return <div>Loading...</div>;
  return <MessageEditor initial={data?.message} />;
}
