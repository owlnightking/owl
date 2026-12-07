import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs-plugin-react";
import qiankun from "vite-plugin-qiankun";
import { resolve } from "node:path";
import { vditorPlugin } from "../../scripts/vite-plugins/vditor-serve";

/**
 * admin-web 同时以 admin / mid 两个微应用名挂载（业务中台复用本产物）。
 * vite-plugin-qiankun 只按插件名注入 window.admin 生命周期，这里把 mid 别名过去，
 * 须在 qiankun 的 transformIndexHtml 之后执行。
 */
function qiankunMidAlias(): Plugin {
  return {
    name: "qiankun-mid-alias",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        if (!html.includes("window.admin")) return html;
        const alias = "<script>if(window.admin&&!window.mid){window.mid=window.admin;}</script>";
        if (html.includes("window.mid=window.admin")) return html;
        return html.replace("</body>", `${alias}</body>`);
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const rootEnv = loadEnv(mode, resolve(__dirname, "../.."), "");
  const apiPort = rootEnv.API_PORT ?? "3000";
  return {
    base: "/admin/",
    plugins: [
      react(),
      qiankun("admin", {
        useDevMode: true,
      }),
      qiankunMidAlias(),
      vditorPlugin(),
    ],
    server: {
      host: "0.0.0.0",
      port: Number(rootEnv.ADMIN_WEB_PORT ?? 5274),
      cors: true,
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
      proxy: {
        "/api": {
          target: `http://localhost:${apiPort}`,
          changeOrigin: true,
        },
      },
    },
  };
});
