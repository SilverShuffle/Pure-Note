/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Produces a minimal self-contained server in .next/standalone (used by the Dockerfile).
  output: "standalone",
};

export default nextConfig;
