import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pdfjs-dist"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "qsbyvztxrlnpujjakrfh.supabase.co", pathname: "/storage/v1/object/sign/book-files/**" }],
    minimumCacheTTL: 21600,
  },
};
export default nextConfig;
