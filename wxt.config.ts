import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "MapCrab – Google Maps Scraper",
    description: "Scrape Google Maps business data and export as CSV/JSON",
    version: "1.0.0",
    permissions: ["storage", "tabs", "scripting", "downloads", "activeTab"],
    host_permissions: [
      "https://www.google.com/maps/*",
      "https://maps.google.com/*",
    ],
  },
});
