import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "react-vendor",
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)/,
            },
            {
              name: "ui-vendor",
              test: /node_modules[\\/](@radix-ui|lucide-react|sonner|class-variance-authority|clsx|tailwind-merge)/,
            },
            {
              name: "data-vendor",
              test: /node_modules[\\/](@tanstack|axios|zustand|zod|react-hook-form|@hookform|date-fns|socket\.io-client)/,
            },
            {
              name: "emoji-data",
              test: /node_modules[\\/]@emoji-mart[\\/]data/,
            },
            {
              name: "emoji-mart",
              test: /node_modules[\\/]emoji-mart/,
            },
          ],
        },
      },
    },
  },
});
