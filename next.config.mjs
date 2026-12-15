export default {
  env: {
    NEXT_PUBLIC_AI_AVAILABLE:
      process.env.ENABLE_GATEWAY === "1" &&
      (process.env.VERCEL ||
        process.env.VERCEL_OIDC_TOKEN ||
        process.env.AI_GATEWAY_API_KEY)
        ? "yes"
        : "no",
  },
  devIndicators: false,
  poweredByHeader: false,
};
