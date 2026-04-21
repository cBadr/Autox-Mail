const WORKER_URL = `http://127.0.0.1:${process.env.WORKER_PORT || 4001}`;

export async function notifyWorker(payload: any) {
  try {
    const res = await fetch(`${WORKER_URL}/event`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
