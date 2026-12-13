export default {
  env: {
    NEXT_PUBLIC_AI_AVAILABLE:
      process.env.NEBIUS_API_KEY && process.env.NEBIUS_MODEL_ID ? "yes" : "no",
  },
  devIndicators: false,
  poweredByHeader: false,
};
