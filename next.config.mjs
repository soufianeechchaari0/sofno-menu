export default {
  reactStrictMode: true,
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/", destination: "/landing.html" },
        { source: "/demo", destination: "/demo.html" },
      ],
    };
  },
};
