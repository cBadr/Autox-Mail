"use client";
import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;
export function getSocket() {
  if (!socket) {
    const port = process.env.NEXT_PUBLIC_SOCKET_PORT || "4002";
    const url = typeof window !== "undefined" ? `${window.location.protocol}//${window.location.hostname}:${port}` : "";
    socket = io(url, { transports: ["websocket", "polling"], autoConnect: true });
  }
  return socket;
}
