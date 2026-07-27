/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Production builds go to .next-build so `npm run build` never wipes the dev
  // server's chunks out from under a running `npm run dev`. (npm sets
  // npm_lifecycle_event to the script name; cross-platform, no extra dep.)
  distDir: ['build', 'start'].includes(process.env.npm_lifecycle_event ?? '') ? '.next-build' : '.next',
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
      },
    ],
  },
};

export default nextConfig;
