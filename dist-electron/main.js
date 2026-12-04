import { app as c, dialog as P, ipcMain as d, BrowserWindow as I, Menu as T, session as _ } from "electron";
import { fileURLToPath as j } from "node:url";
import r from "node:path";
import { randomUUID as z } from "node:crypto";
import u from "node:fs/promises";
const h = () => r.join(c.getPath("userData"), "sounds", "audio"), O = () => r.join(c.getPath("userData"), "sounds", "library.json");
function p(t) {
  if (typeof t != "string" || !/^[\w-]+$/.test(t))
    throw new Error("Invalid sound ID");
}
async function l() {
  const t = O();
  try {
    const n = await u.readFile(t, "utf-8");
    return JSON.parse(n);
  } catch (n) {
    if (n.code === "ENOENT")
      return [];
    throw n;
  }
}
async function g(t) {
  const n = O();
  await u.mkdir(r.dirname(n), { recursive: !0 }), await u.writeFile(n, JSON.stringify(t, null, 2), "utf-8");
}
async function A(t) {
  p(t);
  const o = (await l()).find((a) => a.id === t);
  if (!o)
    throw new Error("Sound not found");
  const i = r.join(h(), o.fileName), s = await u.readFile(i);
  return new Uint8Array(s);
}
async function N(t, n) {
  if (p(t), typeof n != "string")
    throw new Error("Invalid sound name");
  const o = n.trim().slice(0, 80);
  if (!o)
    throw new Error("Sound name cannot be empty");
  const i = await l(), s = i.findIndex((m) => m.id === t);
  if (s === -1)
    throw new Error("Sound not found");
  const a = {
    ...i[s],
    name: o
  };
  return i[s] = a, await g(i), a;
}
async function L(t) {
  p(t);
  const n = await l(), o = n.find((a) => a.id === t);
  if (!o)
    throw new Error("Sound not found");
  const i = n.filter((a) => a.id !== t);
  await g(i);
  const s = r.join(h(), o.fileName);
  try {
    await u.unlink(s);
  } catch (a) {
    if (a.code !== "ENOENT")
      throw a;
  }
  return { id: t };
}
const E = {
  title: "Import Sounds",
  properties: ["openFile", "multiSelections"],
  filters: [
    {
      name: "Audio Files",
      extensions: ["mp3", "wav", "ogg", "m4a", "flac"]
    }
  ]
};
async function C(t) {
  const n = t ? await P.showOpenDialog(t, E) : await P.showOpenDialog(E);
  if (n.canceled || n.filePaths.length === 0)
    return [];
  const o = h();
  await u.mkdir(o, { recursive: !0 });
  const i = await l(), s = [];
  for (const a of n.filePaths) {
    const m = r.basename(a), f = r.extname(a).toLowerCase(), y = z(), S = `${y}${f}`, R = r.join(o, S);
    await u.copyFile(a, R);
    const b = {
      id: y,
      name: r.basename(m, f),
      originalName: m,
      fileName: S,
      extension: f,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    i.push(b), s.push(b);
  }
  return await g(i), s;
}
function U(t) {
  d.handle("soundboard:import", async () => C(t())), d.handle("soundboard:list", async () => l()), d.handle("soundboard:get-audio", async (n, o) => A(o)), d.handle(
    "soundboard:rename",
    async (n, o, i) => N(o, i)
  ), d.handle("soundboard:delete", async (n, o) => L(o));
}
const x = r.dirname(j(import.meta.url));
process.env.APP_ROOT = r.join(x, "..");
const w = process.env.VITE_DEV_SERVER_URL, W = r.join(process.env.APP_ROOT, "dist-electron"), v = r.join(process.env.APP_ROOT, "dist");
process.env.VITE_PUBLIC = w ? r.join(process.env.APP_ROOT, "public") : v;
let e = null;
function V() {
  d.handle("window:minimize", () => {
    e == null || e.minimize();
  }), d.handle("window:toggle-maximize", () => e ? (e.isMaximized() ? e.unmaximize() : e.maximize(), e.isMaximized()) : !1), d.handle("window:close", () => {
    e == null || e.close();
  }), d.handle("window:is-maximized", () => (e == null ? void 0 : e.isMaximized()) ?? !1);
}
function D() {
  e = new I({
    width: 960,
    height: 640,
    minWidth: 720,
    minHeight: 520,
    frame: !1,
    autoHideMenuBar: !0,
    backgroundColor: "#090a0b",
    icon: r.join(process.env.VITE_PUBLIC, "electron-vite.svg"),
    webPreferences: {
      preload: r.join(x, "preload.mjs"),
      contextIsolation: !0,
      nodeIntegration: !1
    }
  }), e.setMenuBarVisibility(!1), e.on("maximize", () => {
    e == null || e.webContents.send("window:maximized-changed", !0);
  }), e.on("unmaximize", () => {
    e == null || e.webContents.send("window:maximized-changed", !1);
  }), e.webContents.on("did-finish-load", () => {
    e == null || e.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  }), w ? e.loadURL(w) : e.loadFile(r.join(v, "index.html"));
}
c.on("window-all-closed", () => {
  process.platform !== "darwin" && (c.quit(), e = null);
});
c.on("activate", () => {
  I.getAllWindows().length === 0 && D();
});
c.whenReady().then(() => {
  T.setApplicationMenu(null), _.defaultSession.setPermissionRequestHandler(
    (t, n, o, i) => {
      var s;
      if (n === "media" && "mediaTypes" in i && ((s = i.mediaTypes) != null && s.includes("audio"))) {
        o(!0);
        return;
      }
      o(!1);
    }
  ), _.defaultSession.setPermissionCheckHandler(
    (t, n, o, i) => n === "media" && i.mediaType === "audio"
  ), V(), U(() => e), D();
});
export {
  W as MAIN_DIST,
  v as RENDERER_DIST,
  w as VITE_DEV_SERVER_URL
};
