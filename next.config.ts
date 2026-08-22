import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    /**
     * Remote images are blocked unless allow-listed, so an admin pasting a team
     * logo URL would otherwise throw on every page that renders a crest.
     * Team logos, player/manager photos and news covers live in Supabase
     * Storage: https://<project-ref>.supabase.co/storage/v1/object/public/...
     */
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        port: "",
        pathname: "/storage/v1/object/public/**",
        search: "",
      },
    ],
  },
};

export default nextConfig;
