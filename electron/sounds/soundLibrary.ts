import { app } from "electron";
import fs from "node:fs/promises";
import path from "node:path";
import type { SoundItem } from "./types";

export const getSoundDirectory = () =>
  path.join(app.getPath("userData"), "sounds", "audio");

export const getLibraryPath = () =>
  path.join(app.getPath("userData"), "sounds", "library.json");

function assertValidSoundId(id: string): void {
  // Only accept IDs from the saved library. Never accept arbitrary paths.
  if (typeof id !== "string" || !/^[\w-]+$/.test(id)) {
    throw new Error("Invalid sound ID");
  }
}

export async function readLibrary(): Promise<SoundItem[]> {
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

export async function writeLibrary(sounds: SoundItem[]): Promise<void> {
  const libraryPath = getLibraryPath();

  await fs.mkdir(path.dirname(libraryPath), { recursive: true });
  await fs.writeFile(libraryPath, JSON.stringify(sounds, null, 2), "utf-8");
}

export async function readSoundAudio(id: string): Promise<Uint8Array> {
  assertValidSoundId(id);

  const sounds = await readLibrary();
  const sound = sounds.find((item) => item.id === id);

  if (!sound) {
    throw new Error("Sound not found");
  }

  const filePath = path.join(getSoundDirectory(), sound.fileName);
  const buffer = await fs.readFile(filePath);

  // Return serializable audio bytes to the renderer.
  return new Uint8Array(buffer);
}

export async function renameSound(
  id: string,
  newName: string,
): Promise<SoundItem> {
  assertValidSoundId(id);

  if (typeof newName !== "string") {
    throw new Error("Invalid sound name");
  }

  const trimmedName = newName.trim().slice(0, 80);
  if (!trimmedName) {
    throw new Error("Sound name cannot be empty");
  }

  const sounds = await readLibrary();
  const targetIndex = sounds.findIndex((item) => item.id === id);

  if (targetIndex === -1) {
    throw new Error("Sound not found");
  }

  const updatedSound: SoundItem = {
    ...sounds[targetIndex],
    name: trimmedName,
  };

  sounds[targetIndex] = updatedSound;
  await writeLibrary(sounds);

  return updatedSound;
}

export async function deleteSound(id: string): Promise<{ id: string }> {
  assertValidSoundId(id);

  const sounds = await readLibrary();
  const target = sounds.find((item) => item.id === id);

  if (!target) {
    throw new Error("Sound not found");
  }

  const remainingSounds = sounds.filter((item) => item.id !== id);
  await writeLibrary(remainingSounds);

  const filePath = path.join(getSoundDirectory(), target.fileName);
  try {
    await fs.unlink(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }

  return { id };
}
