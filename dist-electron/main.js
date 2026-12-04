import { app as u, dialog as _, ipcMain as c, BrowserWindow as b, session as E } from "electron";
import { fileURLToPath as j } from "node:url";
import r from "node:path";
import { randomUUID as N } from "node:crypto";
import d from "node:fs/promises";
const p = () => r.join(u.getPath("userData"), "sounds", "audio"), O = () => r.join(u.getPath("userData"), "sounds", "library.json");
function h(e) {
  if (typeof e != "string" || !/^[\w-]+$/.test(e))
    throw new Error("Invalid sound ID");
}
async function l() {
  const e = O();
  try {
    const n = await d.readFile(e, "utf-8");
    return JSON.parse(n);
  } catch (n) {
    if (n.code === "ENOENT")
      return [];
    throw n;
  }
}
async function y(e) {
  const n = O();
  await d.mkdir(r.dirname(n), { recursive: !0 }), await d.writeFile(n, JSON.stringify(e, null, 2), "utf-8");
}
async function A(e) {
  h(e);
  const t = (await l()).find((i) => i.id === e);
  if (!t)
    throw new Error("Sound not found");
  const o = r.join(p(), t.fileName), s = await d.readFile(o);
  return new Uint8Array(s);
}
async function L(e, n) {
  if (h(e), typeof n != "string")
    throw new Error("Invalid sound name");
  const t = n.trim().slice(0, 80);
  if (!t)
    throw new Error("Sound name cannot be empty");
  const o = await l(), s = o.findIndex((f) => f.id === e);
  if (s === -1)
    throw new Error("Sound not found");
  const i = {
    ...o[s],
    name: t
  };
  return o[s] = i, await y(o), i;
}
async function U(e) {
  h(e);
  const n = await l(), t = n.find((i) => i.id === e);
  if (!t)
    throw new Error("Sound not found");
  const o = n.filter((i) => i.id !== e);
  await y(o);
  const s = r.join(p(), t.fileName);
  try {
    await d.unlink(s);
  } catch (i) {
    if (i.code !== "ENOENT")
      throw i;
  }
  return { id: e };
}
const I = {
  title: "Import Sounds",
  properties: ["openFile", "multiSelections"],
  filters: [
    {
      name: "Audio Files",
      extensions: ["mp3", "wav", "ogg", "m4a", "flac"]
    }
  ]
};
async function V(e) {
  const n = e ? await _.showOpenDialog(e, I) : await _.showOpenDialog(I);
  if (n.canceled || n.filePaths.length === 0)
    return [];
  const t = p();
  await d.mkdir(t, { recursive: !0 });
  const o = await l(), s = [];
  for (const i of n.filePaths) {
    const f = r.basename(i), m = r.extname(i).toLowerCase(), g = N(), S = `${g}${m}`, T = r.join(t, S);
    await d.copyFile(i, T);
    const P = {
      id: g,
      name: r.basename(f, m),
      originalName: f,
      fileName: S,
      extension: m,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    o.push(P), s.push(P);
  }
  return await y(o), s;
}
function x(e) {
  c.handle("soundboard:import", async () => V(e())), c.handle("soundboard:list", async () => l()), c.handle("soundboard:get-audio", async (n, t) => A(t)), c.handle(
    "soundboard:rename",
    async (n, t, o) => L(t, o)
  ), c.handle("soundboard:delete", async (n, t) => U(t));
}
const v = r.dirname(j(import.meta.url));
process.env.APP_ROOT = r.join(v, "..");
const w = process.env.VITE_DEV_SERVER_URL, B = r.join(process.env.APP_ROOT, "dist-electron"), D = r.join(process.env.APP_ROOT, "dist");
process.env.VITE_PUBLIC = w ? r.join(process.env.APP_ROOT, "public") : D;
let a = null;
function R() {
  a = new b({
    icon: r.join(process.env.VITE_PUBLIC, "electron-vite.svg"),
    webPreferences: {
      preload: r.join(v, "preload.mjs"),
      contextIsolation: !0,
      nodeIntegration: !1
    }
  }), a.webContents.on("did-finish-load", () => {
    a == null || a.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  }), w ? a.loadURL(w) : a.loadFile(r.join(D, "index.html"));
}
u.on("window-all-closed", () => {
  process.platform !== "darwin" && (u.quit(), a = null);
});
u.on("activate", () => {
  b.getAllWindows().length === 0 && R();
});
u.whenReady().then(() => {
  E.defaultSession.setPermissionRequestHandler(
    (e, n, t, o) => {
      var s;
      if (n === "media" && "mediaTypes" in o && ((s = o.mediaTypes) != null && s.includes("audio"))) {
        t(!0);
        return;
      }
      t(!1);
    }
  ), E.defaultSession.setPermissionCheckHandler(
    (e, n, t, o) => n === "media" && o.mediaType === "audio"
  ), x(() => a), R();
});
export {
  B as MAIN_DIST,
  D as RENDERER_DIST,
  w as VITE_DEV_SERVER_URL
};
