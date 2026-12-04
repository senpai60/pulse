import { dialog, type BrowserWindow, type OpenDialogOptions } from "electron";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getSoundDirectory, readLibrary, writeLibrary } from "./soundLibrary";
import type { SoundItem } from "./types";

const AUDIO_DIALOG_OPTIONS: OpenDialogOptions = {
  title: "Import Sounds",
  properties: ["openFile", "multiSelections"],
  filters: [
    {
      name: "Audio Files",
      extensions: ["mp3", "wav", "ogg", "m4a", "flac"],
    },
  ],
};

export async function importSounds(
  parentWindow?: BrowserWindow | null,
): Promise<SoundItem[]> {
  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, AUDIO_DIALOG_OPTIONS)
    : await dialog.showOpenDialog(AUDIO_DIALOG_OPTIONS);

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
