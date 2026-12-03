const fs = require("fs");
const path = require("path");

// One id per deploy. It is baked into the website and stamped into public/sw.js, so every deploy is a new version
// that installed phones pick up by themselves. (Vercel gives a different deployment id for every deploy, even a redeploy.)
const BUILD_ID = process.env.FS_BUILD_ID || (process.env.FS_BUILD_ID = (process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || Date.now().toString(36)).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40));
try {
  const tpl = fs.readFileSync(path.join(__dirname, "scripts", "sw.template.js"), "utf8");
  fs.writeFileSync(path.join(__dirname, "public", "sw.js"), tpl.replace(/__BUILD_ID__/g, BUILD_ID));
} catch (e) { console.warn("could not write public/sw.js:", e.message); }

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: { NEXT_PUBLIC_BUILD_ID: BUILD_ID },
  poweredByHeader: false,
  compress: true,
  experimental: { optimizePackageImports: ["lucide-react", "recharts"] },
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    return [
      { source: "/(.*)", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" }] },
      { source: "/icons/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, immutable" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }] },
      { source: "/manifest.webmanifest", headers: [{ key: "Content-Type", value: "application/manifest+json" }] },
    ];
  },
};
module.exports = nextConfig;
