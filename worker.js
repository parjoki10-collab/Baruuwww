export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);
    if (url.pathname === "/api/generate" && request.method === "POST") {
      try {
        const { prompt } = await request.json();
        const endpoint = env.SENSENOVA_ENDPOINT || "https://token.sensenova.ai/v1/chat/completions";
        const model = env.SENSENOVA_MODEL || "sensenova-6.9-flash";
        const apiKey = env.SENSENOVA_API_KEY;

        if (!apiKey) {
          return new Response(
            JSON.stringify({ error: "SENSENOVA_API_KEY belum diset di Worker Secrets." }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const upstream = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "user",
                content: prompt,
              },
            ],
          }),
        });

        const rawText = await upstream.text();
        if (!upstream.ok) {
          return new Response(
            JSON.stringify({ error: `Upstream HTTP ${upstream.status}`, detail: rawText }),
            { status: upstream.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        let parsed;
        try {
          parsed = JSON.parse(rawText);
        } catch {
          return new Response(
            JSON.stringify({ error: "Respons upstream bukan JSON valid.", raw: rawText }),
            { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Ekstrak gambar jika respons menyertakan data URL / base64 di content
        const content = parsed?.choices?.[0]?.message?.content;
        let imageUrl = "";
        if (typeof content === "string") {
          const dataUrlMatch = content.match(/data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+/);
          const httpImgMatch = content.match(/https?:\/\/[^\s)"']+\.(?:png|jpg|jpeg|webp)(?:\?[^\s)"']*)?/i);
          imageUrl = dataUrlMatch?.[0] || httpImgMatch?.[0] || "";
        }

        if (!imageUrl) {
          return new Response(
            JSON.stringify({
              error: "Model chat completions tidak mengembalikan URL/base64 gambar.",
              reply: content ?? null,
            }),
            { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(JSON.stringify({ imageUrl }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (err) {
        return new Response(
          JSON.stringify({ error: String(err) }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    return new Response("Pixel RPG API Worker Aktif", { headers: corsHeaders });
  },
};
