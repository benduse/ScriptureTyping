import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // The site lives at https://benduse.github.io/ScriptureTyping/
  base: "/ScriptureTyping/",
});
