/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Production builds go to .next-build so `npm run build` never wipes the dev
  // server's chunks out from under a running `npm run dev`. (npm sets
  // npm_lifecycle_event to the script name; cross-platform, no extra dep.)
  //
  // NEXT_DIST_DIR overrides it entirely. The stub-AI verification scripts start their
  // own `next dev` in this same directory, and sharing .next with an already-running
  // server corrupts its route manifest — the running server then 404s on routes it had
  // served a moment earlier.
  distDir:
    process.env.NEXT_DIST_DIR ||
    (['build', 'start'].includes(process.env.npm_lifecycle_event ?? '') ? '.next-build' : '.next'),
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/uploads/:filename',
        destination: '/api/uploads/:filename',
      },
    ];
  },
};

export default nextConfig;
