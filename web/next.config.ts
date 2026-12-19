import type { NextConfig } from "next";

// Product and category photos live in our public Supabase Storage bucket.
const supabaseUrl = process.env.SUPABASE_URL;

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: supabaseUrl ? [new URL(`${supabaseUrl}/storage/v1/object/public/public-assets/**`)] : [],
  },
  experimental: {
    // Photo uploads. The browser shrinks them first, so they're normally well below this.
    serverActions: { bodySizeLimit: "4mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
