/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],

  theme: {
    extend: {
      colors: {
        teal: {
          50: "#fbf6f2",
          100: "#f4e8de",
          200: "#e8d0bc",
          300: "#d8b092",
          400: "#c8906b",
          500: "#b67853",
          600: "#a66b48",
          700: "#925b3d",
          800: "#794b35",
          900: "#633e31",
        },
      },
      keyframes: {
        slideIn: {
          "0%": {
            opacity: "0",
            transform: "translateX(-20px)",
          },
          "100%": {
            opacity: "1",
            transform: "translateX(0)",
          },
        },

        fadeIn: {
          "0%": {
            opacity: "0",
            transform: "translateY(10px)",
          },
          "100%": {
            opacity: "1",
            transform: "translateY(0)",
          },
        },
      },

      animation: {
        slideIn: "slideIn 0.5s ease-out",
        fadeIn: "fadeIn 0.6s ease-out",
      },
    },
  },

  plugins: [],
};
