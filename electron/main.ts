import { app, BrowserWindow, Menu, ipcMain, session } from "electron";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { registerSoundboardHandlers } from "./sounds";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

process.env.APP_ROOT = path.join(__dirname, "..");

export const VITE_DEV_SERVER_URL = process.env["VITE_DEV_SERVER_URL"];
export const MAIN_DIST = path.join(process.env.APP_ROOT, "dist-electron");
export const RENDERER_DIST = path.join(process.env.APP_ROOT, "dist");

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL
  ? path.join(process.env.APP_ROOT, "public")
  : RENDERER_DIST;

let win: BrowserWindow | null = null;

function registerWindowHandlers() {
  ipcMain.handle("window:minimize", () => {
    win?.minimize();
  });

  ipcMain.handle("window:toggle-maximize", () => {
    if (!win) return false;
    if (win.isMaximized()) {
      win.unmaximize();
    } else {
      win.maximize();
    }
    return win.isMaximized();
  });

  ipcMain.handle("window:close", () => {
    win?.close();
  });

  ipcMain.handle("window:is-maximized", () => {
    return win?.isMaximized() ?? false;
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 960,
    height: 640,
    minWidth: 720,
    minHeight: 520,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: "#090a0b",
    icon: path.join(process.env.VITE_PUBLIC!, "electron-vite.svg"),
    webPreferences: {
      preload: path.join(__dirname, "preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setMenuBarVisibility(false);

  win.on("maximize", () => {
    win?.webContents.send("window:maximized-changed", true);
  });

  win.on("unmaximize", () => {
    win?.webContents.send("window:maximized-changed", false);
  });

  win.webContents.on("did-finish-load", () => {
    win?.webContents.send("main-process-message", new Date().toLocaleString());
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
  Menu.setApplicationMenu(null);

  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback, details) => {
      if (
        permission === "media" &&
        "mediaTypes" in details &&
        details.mediaTypes?.includes("audio")
      ) {
        callback(true);
        return;
      }

      callback(false);
    },
  );

  session.defaultSession.setPermissionCheckHandler(
    (_webContents, permission, _requestingOrigin, details) => {
      if (permission === "media" && details.mediaType === "audio") {
        return true;
      }

      return false;
    },
  );

  registerWindowHandlers();
  registerSoundboardHandlers(() => win);
  createWindow();
});
