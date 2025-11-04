/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@workspace/ui"],
  typescript: {
    // Disable type checking during build - handle it separately
    ignoreBuildErrors: true,
  },
  eslint: {
    // Disable ESLint during build - handle it separately
    ignoreDuringBuilds: true,
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:8000/:path*", // Proxy to API server
      },
    ]
  },
}

export default nextConfig
