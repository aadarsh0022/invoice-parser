/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "@invoice-parser/db",
    "@invoice-parser/ocr",
    "@invoice-parser/storage",
    "@invoice-parser/integrations",
    "@invoice-parser/worker",
  ],
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
