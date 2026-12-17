/** @type {import('next').NextConfig} */
const nextConfig =
  process.env.NODE_ENV === "production"
    ? { output: "export" } // plain files in out/, served by server.py
    : {
        // While editing the page, pass questions on to server.py.
        rewrites: async () => [
          {
            source: "/api/:path*",
            destination: "http://localhost:8000/api/:path*",
          },
        ],
      };

export default nextConfig;
