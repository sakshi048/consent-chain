// Vercel evaluates this file at build time. The backend URL is public.
const origin = (process.env.RENDER_API_ORIGIN || "").trim().replace(/\/$/, "");
if (origin && !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(origin)) {
    throw new Error("RENDER_API_ORIGIN must be the HTTPS Render service origin without a path.");
}
const route = (source: string) => ({
    source,
    destination: origin ? origin + source : "/backend-pending.json",
});

export const config = {
    framework: "vite",
    buildCommand: "npm run build",
    outputDirectory: "dist",
    rewrites: [
        route("/api/:path*"),
        route("/bank/authorization/:path*"),
        route("/healthz"),
        { source: "/(.*)", destination: "/index.html" },
    ],
    headers: [{
        source: "/(.*)",
        headers: [
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "X-Frame-Options", value: "DENY" },
            { key: "Referrer-Policy", value: "no-referrer" },
        ],
    }],
};
