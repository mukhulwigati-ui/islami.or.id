// Exact ads.txt ownership proof; no advertising script or donation access.
const ADS = "google.com, pub-3697384512477626, DIRECT, f08c47fec0942fa0\n";
const hosts = new Set(["islami.or.id", "www.islami.or.id"]);
export default {
  fetch(request) {
    const url = new URL(request.url);
    if (!hosts.has(url.hostname) || url.pathname !== "/ads.txt") {
      return new Response(null, { status: 404 });
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    return new Response(request.method === "HEAD" ? null : ADS, { headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    }});
  }
};
