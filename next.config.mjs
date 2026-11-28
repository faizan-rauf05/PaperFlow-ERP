/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // The PDFs read the logo and the Arabic font from disk; make sure serverless bundles carry them.
  outputFileTracingIncludes: {
    "/api/**/*": ["./public/logo.png", "./lib/pdf/fonts/*"],
  },
  async redirects() {
    return [
      {
        source: "/auth/login",
        destination: "/login",
        permanent: false,
      },
      {
        source: "/auth/forgot-password",
        destination: "/forgot-password",
        permanent: false,
      },
      {
        source: "/auth/setup-password",
        destination: "/setup-password",
        permanent: false,
      },
      {
        source: "/auth/reset-password",
        destination: "/reset-password",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
