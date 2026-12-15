// The spike proves that module imports resolve, not linting: eslint is its own gate (npm run lint).
export default {
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: false },
};
