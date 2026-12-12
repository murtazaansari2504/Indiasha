/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#EBF7F1",
          100: "#D2EDE0",
          200: "#A6DCC1",
          400: "#3FB380",
          500: "#1F9C68",
          600: "#16794F",
          700: "#10603F",
          900: "#0B3F29",
        },
        ink: {
          900: "#12201A",
          700: "#33443C",
          500: "#5C6B63",
          300: "#94A39B",
        },
        surface: {
          DEFAULT: "#FAFAF8",
          card: "#FFFFFF",
          border: "#E5E9E4",
        },
        risk: {
          high: "#C4392B",
          highBg: "#FCEDEB",
          medium: "#B4780A",
          mediumBg: "#FCF3E3",
          low: "#16794F",
          lowBg: "#EBF7F1",
        },
      },
      fontFamily: {
        display: ["Manrope", "sans-serif"],
        body: ["Inter", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(18,32,26,0.04), 0 4px 14px rgba(18,32,26,0.05)",
        soft: "0 1px 3px rgba(18,32,26,0.06)",
      },
      borderRadius: {
        xl2: "1.1rem",
      },
    },
  },
  plugins: [],
};
