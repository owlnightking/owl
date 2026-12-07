import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ConfigProvider } from "@arco-design/web-react";
import { renderWithQiankun, qiankunWindow, type QiankunProps } from "vite-plugin-qiankun/dist/helper";
import "@arco-design/web-react/es/_util/react-19-adapter";
import "@arco-design/web-react/dist/css/arco.css";
import "./index.css";
import App from "./App";
import { getQiankunPopupContainer } from "./utils/qiankun";
import { resolveShell } from "./shell";

let root: ReactDOM.Root | null = null;

function render(props: QiankunProps) {
  const { container } = props;
  const dom = container ? container.querySelector("#root") || container : document.getElementById("root");

  if (!dom) {
    return;
  }

  // /admin=管理后台，/mid=业务中台（portal 传入 routerBase）
  const basename = (props.routerBase as string | undefined) || "/admin";
  const shell = resolveShell(basename);

  root = ReactDOM.createRoot(dom);
  root.render(
    <React.StrictMode>
      <ConfigProvider
        getPopupContainer={getQiankunPopupContainer}
        componentConfig={{ Modal: { getPopupContainer: getQiankunPopupContainer } }}
      >
        <BrowserRouter basename={basename}>
          <App shell={shell} />
        </BrowserRouter>
      </ConfigProvider>
    </React.StrictMode>
  );
}

const lifecycle = {
  mount(props: QiankunProps) {
    render(props);
  },
  bootstrap() {
    return Promise.resolve();
  },
  unmount() {
    root?.unmount();
    root = null;
  },
  update() {
    return Promise.resolve();
  },
};

renderWithQiankun(lifecycle);

// 双保险：vite 插件已在 HTML 注入 mid→admin 别名；模块执行时再兜一次
if (qiankunWindow.__POWERED_BY_QIANKUN__) {
  const w = window as typeof window & { mid?: typeof lifecycle; admin?: typeof lifecycle };
  if (w.admin && !w.mid) {
    w.mid = w.admin;
  }
}

if (!qiankunWindow.__POWERED_BY_QIANKUN__) {
  render({});
}
