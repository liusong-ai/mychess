// src/api/lsStudio.ts

export interface ModelInfo {
  id: string;
  name: string;
}

export interface LSStudioRequest {
  modelId: string;
  board: Record<string, any>;
  turn: "w" | "b";
  lastMove?: { from: string; to: string };
}

export interface LSStudioResponse {
  move: { from: string; to: string; promotion?: string };
  score?: number;
  depth?: number;
  pv?: string[];
}

const LS_STUDIO_BASE_URL = "http://192.168.50.62:1234";

function buildChessPrompt(request: LSStudioRequest): string {
  return `
You are a chess engine assistant.

Return ONLY valid JSON. Do not explain.

The JSON format must be:
{
  "move": {
    "from": "e2",
    "to": "e4",
    "promotion": "q"
  }
}

Rules:
- "from" and "to" must be valid algebraic board coordinates.
- Use promotion only when a pawn promotes.
- It is ${request.turn === "w" ? "White" : "Black"} to move.
- Choose one legal chess move.

Board state:
${JSON.stringify(request.board, null, 2)}

Last move:
${request.lastMove ? JSON.stringify(request.lastMove) : "none"}
`.trim();
}

function extractJson(text: string): any {
  const cleaned = text
    .replace(/```json/g, "")
    .replace(/```/g, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error(`Model did not return JSON: ${text}`);
    }
    return JSON.parse(match[0]);
  }
}

export async function callLsStudioAI(
  request: LSStudioRequest
): Promise<LSStudioResponse> {
  const resp = await fetch(`${LS_STUDIO_BASE_URL}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer lmstudio",
    },
    body: JSON.stringify({
      model: request.modelId,
      temperature: 0.2,
      max_tokens: 512,
      messages: [
        {
          role: "system",
          content:
            "You are a strict chess move generator. Always return only JSON.",
        },
        {
          role: "user",
          content: buildChessPrompt(request),
        },
      ],
    }),
  });

  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`LM Studio request failed (${resp.status}): ${txt}`);
  }

  const data = await resp.json();
  const content = data?.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error(`LM Studio returned empty response: ${JSON.stringify(data)}`);
  }

  const parsed = extractJson(content);

  if (!parsed?.move?.from || !parsed?.move?.to) {
    throw new Error(`Invalid move response: ${content}`);
  }

  return {
    move: {
      from: parsed.move.from,
      to: parsed.move.to,
      promotion: parsed.move.promotion,
    },
    score: parsed.score,
    depth: parsed.depth,
    pv: parsed.pv,
  };
}

export async function fetchModels(): Promise<ModelInfo[]> {
  const resp = await fetch(`${LS_STUDIO_BASE_URL}/v1/models`, {
    headers: {
      Authorization: "Bearer lmstudio",
    },
  });

  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`Failed to load models (${resp.status}): ${txt}`);
  }

  const json = await resp.json();

  const models = Array.isArray(json?.data) ? json.data : [];

  return models.map((m: any) => ({
    id: m.id,
    name: m.id,
  }));
}