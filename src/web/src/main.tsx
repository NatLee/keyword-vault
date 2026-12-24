import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import { ToastProvider } from "./components/ui";
import { AppProvider } from "./context";

// 中文字型的 @font-face 有兩百多條，比全部樣式還大；另外載入，不擋住第一個畫面。
// 字型本來就是先用系統字、下載好再換上，看到的字不變。
void import("./fonts");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AppProvider>
          <App />
        </AppProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
);
