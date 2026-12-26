import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#24304A",
        navy: "#22395C",
        paper: "#FCF8EE",
        card: "#FFFDF7",
        torii: "#B93325",
        transit: "#0B6B71",
        gold: "#E3AE48",
        amber: "#855A08",
        muted: "#5B6070",
        line: "#DCCFB3",
      },
      fontSize: {
        xs: ["13px", "1.45"],
        sm: ["15px", "1.5"],
      },
      fontFamily: {
        sans: ["var(--font-noto)", '"Noto Sans KR"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 2px 12px rgba(20,35,59,0.06)",
        lift: "0 6px 24px rgba(20,35,59,0.10)",
      },
    },
  },
  plugins: [],
};
export default config;
