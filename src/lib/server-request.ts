export class BodyLimitError extends Error {
  constructor(public readonly limitBytes: number) {
    super(`Request body exceeds ${limitBytes} bytes.`);
    this.name = "BodyLimitError";
  }
}

export async function readLimitedText(request: Request, limitBytes: number): Promise<string> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > limitBytes) throw new BodyLimitError(limitBytes);
  if (!request.body) return "";

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let received = 0;
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > limitBytes) {
      await reader.cancel();
      throw new BodyLimitError(limitBytes);
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}
