/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: process.cwd(),
  async redirects() {
    return [
      {
        source: '/admin',
        destination: '/admin/dashboard',
        permanent: false,
      },
      {
        source: '/recruiter',
        destination: '/recruiter/dashboard',
        permanent: false,
      },
      {
        source: '/candidate',
        destination: '/candidate/dashboard',
        permanent: false,
      },
    ];
  },
};

module.exports = nextConfig;
