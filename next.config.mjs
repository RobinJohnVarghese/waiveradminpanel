/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    BACKEND_URL: process.env.BACKEND_URL,
  },
  images: {
    domains: [
      '127.0.0.1',
      'localhost',
      'waiver-api.ajmalk.com',
      'admin.waiverapp.in',
      'waiverapp.in',
      'api.waiverapp.in',
    ],
    remotePatterns: [
      { protocol: 'http', hostname: '127.0.0.1', pathname: '/**' },
      { protocol: 'http', hostname: 'localhost', pathname: '/**' },
      { protocol: 'https', hostname: 'api.waiverapp.in', pathname: '/**' },
      { protocol: 'https', hostname: 'admin.waiverapp.in', pathname: '/**' },
      { protocol: 'https', hostname: 'waiverapp.in', pathname: '/**' },
      { protocol: 'https', hostname: 'waiver-api.ajmalk.com', pathname: '/**' },
    ],
  },
};

export default nextConfig;
