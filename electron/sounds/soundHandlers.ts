import { ipcMain, type BrowserWindow } from "electron";
import { importSounds } from "./soundImporter";
import {
  deleteSound,
  readLibrary,
  readSoundAudio,
  renameSound,
} from "./soundLibrary";

export function registerSoundboardHandlers(
  getWindow: () => BrowserWindow | null,
): void {
  ipcMain.handle("soundboard:import", async () => {
    return importSounds(getWindow());
  });

  ipcMain.handle("soundboard:list", async () => {
    return readLibrary();
  });

  ipcMain.handle("soundboard:get-audio", async (_event, id: string) => {
    return readSoundAudio(id);
  });

  ipcMain.handle(
    "soundboard:rename",
    async (_event, id: string, newName: string) => {
      return renameSound(id, newName);
    },
  );

  ipcMain.handle("soundboard:delete", async (_event, id: string) => {
    return deleteSound(id);
  });
}
