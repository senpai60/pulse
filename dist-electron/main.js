import { app as s, BrowserWindow as l, session as d } from "electron";
import { fileURLToPath as f } from "node:url";
import n from "node:path";
const p = n.dirname(f(import.meta.url));
process.env.APP_ROOT = n.join(p, "..");
const r = process.env.VITE_DEV_SERVER_URL, P = n.join(process.env.APP_ROOT, "dist-electron"), c = n.join(process.env.APP_ROOT, "dist");
process.env.VITE_PUBLIC = r ? n.join(process.env.APP_ROOT, "public") : c;
let e;
function m() {
  e = new l({
    icon: n.join(process.env.VITE_PUBLIC, "electron-vite.svg"),
    webPreferences: {
      preload: n.join(p, "preload.mjs")
    }
  }), e.webContents.on("did-finish-load", () => {
    e == null || e.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  }), r ? e.loadURL(r) : e.loadFile(n.join(c, "index.html"));
}
s.on("window-all-closed", () => {
  process.platform !== "darwin" && (s.quit(), e = null);
});
s.on("activate", () => {
  l.getAllWindows().length === 0 && m();
});
s.whenReady().then(() => {
  d.defaultSession.setPermissionRequestHandler(
    (_, i, t, o) => {
      var a;
      if (i === "media" && "mediaTypes" in o && ((a = o.mediaTypes) != null && a.includes("audio"))) {
        t(!0);
        return;
      }
      t(!1);
    }
  ), d.defaultSession.setPermissionCheckHandler(
    (_, i, t, o) => i === "media" && o.mediaType === "audio"
  ), m();
});
export {
  P as MAIN_DIST,
  c as RENDERER_DIST,
  r as VITE_DEV_SERVER_URL
};
