import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F6F8FA", ink: { DEFAULT: "#16202E", 50: "#F6F8FA", 400: "#8593A6", 500: "#5B6B80", 600: "#435268" }, line: "#E8ECF0",
        marketing: { 500: "#5A3DD1", 700: "#4328B5" }, sales: { 500: "#095C99", 700: "#064776" }, finance: { 500: "#0C7250", 700: "#07533A" }, clients: { 500: "#9A6416" }
      }, boxShadow: { card: "0 1px 2px rgba(22,32,46,.04), 0 4px 16px rgba(22,32,46,.03)" }
    }
  },
  plugins: []
};
export default config;
