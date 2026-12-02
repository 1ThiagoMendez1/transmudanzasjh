import "server-only";
import { actor, requireRole, limit, fail } from "@/server/core";
export async function estimate(shape: string, input: unknown) {
  const user = requireRole(await actor(), "administrador");
  await limit("gemini", user.id, 20);
  const key = process.env.GEMINI_API_KEY;
  if (!key) fail(503, "Gemini no está configurado");
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(model) +
      ":generateContent",
    {
      method: "POST",
      signal: AbortSignal.timeout(30000),
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text:
                "Estima para una mudanza en Colombia. Usa COP para los gastos y responde en español. Devuelve un objeto JSON con esta estructura: " +
                shape,
            },
          ],
        },
        contents: [{ parts: [{ text: JSON.stringify(input) }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    },
  );
  if (!response.ok) fail(502, "No se pudo consultar Gemini");
  const answer = await response.json();
  return JSON.parse(
    answer.candidates?.[0]?.content?.parts?.[0]?.text || "null",
  );
}
