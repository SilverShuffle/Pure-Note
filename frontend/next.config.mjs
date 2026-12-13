/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Produces a minimal self-contained server in .next/standalone (used by the Dockerfile).
  output: "standalone",
};

export default nextConfig;




// use this only if you want to temporarily forward port locally on VS code

// const nextConfig = {
//   reactStrictMode: true,
//   output: "standalone",
//   allowedDevOrigins: ["*.devtunnels.ms"],
//   async rewrites() {
//     return [{ source: "/api/v1/:path*", destination: "http://localhost:3000/api/v1/:path*" }];
//   },
// };
// export default nextConfig;
