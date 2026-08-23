import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /**
   * Cache Components (Next 16). Everything is dynamic unless it opts in with
   * "use cache", so the public read layer in src/server/public/* is cached and
   * tagged, and admin actions expire exactly the tags they touch.
   */
  cacheComponents: true,

  images: {
    /**
     * Remote images are blocked unless allow-listed, so an admin pasting a team
     * logo URL would otherwise throw on every page that renders a crest.
     * Team crests, player/manager photos and news covers live in Supabase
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
    /**
     * Club crests are SVG. Next refuses to optimise SVG by default because it
     * can carry scripts, so it is enabled together with the hardening Next
     * documents: served as an attachment and under a CSP that forbids scripts
     * and sandboxes the document.
     */
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
};

export default nextConfig;
