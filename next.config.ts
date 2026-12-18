import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pdfjs-dist"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "qsbyvztxrlnpujjakrfh.supabase.co", pathname: "/storage/v1/object/sign/book-files/**" },
      { protocol: "https", hostname: "br-mute-mud-bdzr4gnx.storage.c-8.us-east-2.aws.neon.tech", pathname: "/**" },
      { protocol: "https", hostname: "br-damp-paper-bd53vslh.storage.c-8.us-east-2.aws.neon.tech", pathname: "/**" },
    ],
    minimumCacheTTL: 21600,
  },
};
export default nextConfig;
