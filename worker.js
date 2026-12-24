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
        const apiBase = (env.API_BASE_URL || "https://api.gonkarouter.io/v1").replace(/\/+$/, "");
        const apiKey = env.GONKA_API_KEY || env.MINIMAX_API_KEY;

        if (!apiKey) {
          return new Response(
            JSON.stringify({ error: "API Key belum diset di Worker Secrets." }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const upstream = await fetch(`${apiBase}/images/generations`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: env.IMAGE_MODEL || "MiniMaxAI/MiniMax-M2.7",
            prompt,
            size: "1024x1280",
            n: 1,
          }),
        });

        const resultText = await upstream.text();
        return new Response(resultText, {
          status: upstream.status,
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
