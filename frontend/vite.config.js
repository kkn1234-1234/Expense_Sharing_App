import { defineConfig } from "vite";
const proxy = {
  "/api/auth": "http://127.0.0.1:8281",
  "/api/groups": "http://127.0.0.1:8282",
  "/api/items": "http://127.0.0.1:8282",
};
export default defineConfig({
  server: { proxy, host: "127.0.0.1", port: 5180, strictPort: true },
  preview: {
    proxy,
    host: "127.0.0.1",
    port: 5180,
    strictPort: true,
    cors: false,
  },
});
