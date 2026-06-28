import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: '/convert',
        destination: 'http://127.0.0.1:8000/convert',
      },
      {
        source: '/download/:taskId*',
        destination: 'http://127.0.0.1:8000/download/:taskId*',
      },
      {
        source: '/synctex/:taskId*',
        destination: 'http://127.0.0.1:8000/synctex/:taskId*',
      },
      {
        source: '/synctex-query/:taskId*',
        destination: 'http://127.0.0.1:8000/synctex-query/:taskId*',
      },
      {
        source: '/ws/:path*',
        destination: 'http://127.0.0.1:8000/ws/:path*',
      },
    ];
  },
};

export default nextConfig;
