import { app as o, BrowserWindow as a, session as m } from "electron";
import { fileURLToPath as R } from "node:url";
import n from "node:path";
const d = n.dirname(R(import.meta.url));
process.env.APP_ROOT = n.join(d, "..");
const s = process.env.VITE_DEV_SERVER_URL, P = n.join(process.env.APP_ROOT, "dist-electron"), l = n.join(process.env.APP_ROOT, "dist");
process.env.VITE_PUBLIC = s ? n.join(process.env.APP_ROOT, "public") : l;
let e;
function p() {
  e = new a({
    icon: n.join(process.env.VITE_PUBLIC, "electron-vite.svg"),
    webPreferences: {
      preload: n.join(d, "preload.mjs")
    }
  }), e.webContents.on("did-finish-load", () => {
    e == null || e.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  }), s ? e.loadURL(s) : e.loadFile(n.join(l, "index.html"));
}
o.on("window-all-closed", () => {
  process.platform !== "darwin" && (o.quit(), e = null);
});
o.on("activate", () => {
  a.getAllWindows().length === 0 && p();
});
o.whenReady().then(() => {
  m.defaultSession.setPermissionRequestHandler(
    (_, c, i, t) => {
      var r;
      if (c === "media" && "mediaTypes" in t && ((r = t.mediaTypes) != null && r.includes("audio"))) {
        i(!0);
        return;
      }
      i(!1);
    }
  ), p();
});
export {
  P as MAIN_DIST,
  l as RENDERER_DIST,
  s as VITE_DEV_SERVER_URL
};
