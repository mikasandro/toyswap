/** @type {import('next').NextConfig} */
const nextConfig = {
  // Évite les conflits OneDrive sur le dossier .next (local uniquement — Vercel attend .next)
  ...(process.env.VERCEL ? {} : { distDir: "node_modules/.cache/next" }),
  experimental: {
    serverComponentsExternalPackages: ["@xenova/transformers", "onnxruntime-node"],
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals = [...(config.externals ?? []), "@xenova/transformers", "onnxruntime-node"];
    }
    return config;
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
