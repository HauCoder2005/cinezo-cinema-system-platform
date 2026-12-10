/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: [
      "@mui/material",
      "@mui/icons-material",
      "lucide-react",
      "recharts",
      "framer-motion",
      "@tanstack/react-query",
      "dayjs",
    ],
  },
};

export default nextConfig;
