import { app, BrowserWindow, session, ipcMain, dialog } from "electron";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

process.env.APP_ROOT = path.join(__dirname, "..");

export const VITE_DEV_SERVER_URL = process.env["VITE_DEV_SERVER_URL"];
export const MAIN_DIST = path.join(process.env.APP_ROOT, "dist-electron");
export const RENDERER_DIST = path.join(process.env.APP_ROOT, "dist");

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL
  ? path.join(process.env.APP_ROOT, "public")
  : RENDERER_DIST;

let win: BrowserWindow | null = null;

interface SoundItem {
  id: string;
  name: string;
  originalName: string;
  fileName: string;
  extension: string;
  createdAt: string;
}

const getSoundDirectory = () =>
  path.join(app.getPath("userData"), "sounds", "audio");

const getLibraryPath = () =>
  path.join(app.getPath("userData"), "sounds", "library.json");

async function readLibrary(): Promise<SoundItem[]> {
  const libraryPath = getLibraryPath();

  try {
    const content = await fs.readFile(libraryPath, "utf-8");
    return JSON.parse(content) as SoundItem[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

async function writeLibrary(sounds: SoundItem[]) {
  const libraryPath = getLibraryPath();

  await fs.mkdir(path.dirname(libraryPath), { recursive: true });

  await fs.writeFile(libraryPath, JSON.stringify(sounds, null, 2), "utf-8");
}

async function importSounds() {
  const result = await dialog.showOpenDialog(win ?? undefined, {
    title: "Import Sounds",
    properties: ["openFile", "multiSelections"],
    filters: [
      {
        name: "Audio Files",
        extensions: ["mp3", "wav", "ogg", "m4a", "flac"],
      },
    ],
  });

  if (result.canceled || result.filePaths.length === 0) {
    return [];
  }

  const soundDirectory = getSoundDirectory();

  await fs.mkdir(soundDirectory, { recursive: true });

  const sounds = await readLibrary();
  const importedSounds: SoundItem[] = [];

  for (const sourcePath of result.filePaths) {
    const originalName = path.basename(sourcePath);
    const extension = path.extname(sourcePath).toLowerCase();

    const id = randomUUID();
    const fileName = `${id}${extension}`;
    const destinationPath = path.join(soundDirectory, fileName);

    await fs.copyFile(sourcePath, destinationPath);

    const sound: SoundItem = {
      id,
      name: path.basename(originalName, extension),
      originalName,
      fileName,
      extension,
      createdAt: new Date().toISOString(),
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

  ipcMain.handle("soundboard:get-audio", async (_event, id: string) => {
    // Only accept IDs from the saved library. Never accept arbitrary paths.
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

    // Return serializable audio bytes to the renderer.
    return new Uint8Array(buffer);
  });
}

function createWindow() {
  win = new BrowserWindow({
    icon: path.join(process.env.VITE_PUBLIC!, "electron-vite.svg"),
    webPreferences: {
      preload: path.join(__dirname, "preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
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

  registerSoundboardHandlers();
  createWindow();
});
