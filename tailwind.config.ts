import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./entrypoints/**/*.{ts,tsx,html}",
    "./lib/**/*.{ts,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        maps: {
          red:   "#ea4335",
          blue:  "#4285f4",
          green: "#34a853",
        },
      },
    },
  },
  plugins: [],
};

export default config;
