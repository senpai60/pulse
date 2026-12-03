import { app, BrowserWindow, session, ipcMain, dialog } from "electron";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
const __dirname$1 = path.dirname(fileURLToPath(import.meta.url));
process.env.APP_ROOT = path.join(__dirname$1, "..");
const VITE_DEV_SERVER_URL = process.env["VITE_DEV_SERVER_URL"];
const MAIN_DIST = path.join(process.env.APP_ROOT, "dist-electron");
const RENDERER_DIST = path.join(process.env.APP_ROOT, "dist");
process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, "public") : RENDERER_DIST;
let win = null;
const getSoundDirectory = () => path.join(app.getPath("userData"), "sounds", "audio");
const getLibraryPath = () => path.join(app.getPath("userData"), "sounds", "library.json");
async function readLibrary() {
  const libraryPath = getLibraryPath();
  try {
    const content = await fs.readFile(libraryPath, "utf-8");
    return JSON.parse(content);
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}
async function writeLibrary(sounds) {
  const libraryPath = getLibraryPath();
  await fs.mkdir(path.dirname(libraryPath), { recursive: true });
  await fs.writeFile(libraryPath, JSON.stringify(sounds, null, 2), "utf-8");
}
async function importSounds() {
  const result = await dialog.showOpenDialog(win ?? void 0, {
    title: "Import Sounds",
    properties: ["openFile", "multiSelections"],
    filters: [
      {
        name: "Audio Files",
        extensions: ["mp3", "wav", "ogg", "m4a", "flac"]
      }
    ]
  });
  if (result.canceled || result.filePaths.length === 0) {
    return [];
  }
  const soundDirectory = getSoundDirectory();
  await fs.mkdir(soundDirectory, { recursive: true });
  const sounds = await readLibrary();
  const importedSounds = [];
  for (const sourcePath of result.filePaths) {
    const originalName = path.basename(sourcePath);
    const extension = path.extname(sourcePath).toLowerCase();
    const id = randomUUID();
    const fileName = `${id}${extension}`;
    const destinationPath = path.join(soundDirectory, fileName);
    await fs.copyFile(sourcePath, destinationPath);
    const sound = {
      id,
      name: path.basename(originalName, extension),
      originalName,
      fileName,
      extension,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    sounds.push(sound);
    importedSounds.push(sound);
  }
  await writeLibrary(sounds);
  return importedSounds;
}
function registerSoundboardHandlers() {
  ipcMain.handle("soundboard:import", async () => {
    return importSounds();
  });
  ipcMain.handle("soundboard:list", async () => {
    return readLibrary();
  });
  ipcMain.handle("soundboard:get-audio", async (_event, id) => {
    if (typeof id !== "string" || !/^[\w-]+$/.test(id)) {
      throw new Error("Invalid sound ID");
    }
    const sounds = await readLibrary();
    const sound = sounds.find((item) => item.id === id);
    if (!sound) {
      throw new Error("Sound not found");
    }
    const filePath = path.join(getSoundDirectory(), sound.fileName);
    const buffer = await fs.readFile(filePath);
    return new Uint8Array(buffer);
  });
}
function createWindow() {
  win = new BrowserWindow({
    icon: path.join(process.env.VITE_PUBLIC, "electron-vite.svg"),
    webPreferences: {
      preload: path.join(__dirname$1, "preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.webContents.on("did-finish-load", () => {
    win == null ? void 0 : win.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  });
  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(RENDERER_DIST, "index.html"));
  }
}
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
    win = null;
  }
});
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback, details) => {
      var _a;
      if (permission === "media" && "mediaTypes" in details && ((_a = details.mediaTypes) == null ? void 0 : _a.includes("audio"))) {
        callback(true);
        return;
      }
      callback(false);
    }
  );
  session.defaultSession.setPermissionCheckHandler(
    (_webContents, permission, _requestingOrigin, details) => {
      if (permission === "media" && details.mediaType === "audio") {
        return true;
      }
      return false;
    }
  );
  registerSoundboardHandlers();
  createWindow();
});
export {
  MAIN_DIST,
  RENDERER_DIST,
  VITE_DEV_SERVER_URL
};
