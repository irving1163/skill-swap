/** @type {import('next').NextConfig} */
const staticDemo = process.env.STATIC_DEMO === "1";

const nextConfig = {
  reactStrictMode: true,
  // `npm run build:demo` produces a fully static, browser-only demo (no server needed).
  ...(staticDemo ? { output: "export", trailingSlash: true, images: { unoptimized: true } } : {}),
  async headers() {
    if (staticDemo) return [];
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
