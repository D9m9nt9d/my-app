import type { DateEntry } from '@/components/DateEditor';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// documents/entries/<YYYY-MM-DD>/story.txt
// documents/entries/<YYYY-MM-DD>/image-<timestamp>.<ext>
// documents/entries/<YYYY-MM-DD>/thumb-<timestamp>.jpg
const THUMB_WIDTH = 256;
const entriesRoot = () => new Directory(Paths.document, 'entries');
const dayDir = (key: string) => new Directory(entriesRoot(), key);

export const toDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const getExtension = (uri: string) => uri.match(/\.(\w+)(?:\?|$)/)?.[1] ?? 'jpg';

// all image files in a day folder, with the given prefix, oldest first (names are timestamped)
function filesWithPrefix(dir: Directory, prefix: string): File[] {
  return dir
    .list()
    .filter((item): item is File => item instanceof File && item.name.startsWith(prefix))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const imageFiles = (dir: Directory) => filesWithPrefix(dir, 'image-');
const thumbFiles = (dir: Directory) => filesWithPrefix(dir, 'thumb-');

// If thumbnail fails the preview falls back to the full image
async function createThumbnail(sourceUri: string, destination: File) {
  try {
    const context = ImageManipulator.manipulate(sourceUri);
    context.resize({ width: THUMB_WIDTH });
    const rendered = await context.renderAsync();
    const result = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });

    const temp = new File(result.uri);
    await temp.copy(destination);
    temp.delete();
  } catch (e) {
    console.warn('Could not create thumbnail', e);
  }
}

export function getEntry(date: Date): DateEntry | null {
  const dir = dayDir(toDateKey(date));
  if (!dir.exists) return null;

  const storyFile = new File(dir, 'story.txt');
  const images = imageFiles(dir);
  return {
    imageUri: images.length ? images[images.length - 1].uri : null,
    story: storyFile.exists ? storyFile.textSync() : '',
  };
}

// date key -> preview uri, built once, updated by saveEntry
let imageMapCache: Record<string, string> | null = null;

function previewUri(dir: Directory): string | null {
  const thumbs = thumbFiles(dir);
  const images = imageFiles(dir);
  const preview = thumbs.length ? thumbs[thumbs.length - 1] : images[images.length - 1];
  return preview ? preview.uri : null;
}

export function resetEntryCaches() {
  imageMapCache = null;
  storyMapCache = null;
}

// date key -> true when the day has a story, built once, updated by saveEntry
let storyMapCache: Record<string, boolean> | null = null;

function updateStoryCache(key: string, hasStory: boolean) {
  if (!storyMapCache || (storyMapCache[key] ?? false) === hasStory) return;
  const next = { ...storyMapCache };
  if (hasStory) next[key] = true;
  else delete next[key];
  storyMapCache = next;
}

// the map gets a new identity only when something actually changed
function updateImageCache(key: string, uri: string | null) {
  if (!imageMapCache || (imageMapCache[key] ?? null) === uri) return;
  const next = { ...imageMapCache };
  if (uri) next[key] = uri;
  else delete next[key];
  imageMapCache = next;
}

export async function saveEntry(date: Date, entry: DateEntry) {
  const key = toDateKey(date);
  const dir = dayDir(key);
  const currentImageUri = getEntry(date)?.imageUri ?? null;

  // nothing left to keep: remove the whole day folder
  if (!entry.imageUri && !entry.story) {
    if (dir.exists) dir.delete();
    updateImageCache(key, null);
    updateStoryCache(key, false);
    return;
  }

  const root = entriesRoot();
  if (!root.exists) root.create();
  if (!dir.exists) dir.create();

  const storyFile = new File(dir, 'story.txt');
  if (!storyFile.exists) storyFile.create();
  storyFile.write(entry.story);

  if (entry.imageUri !== currentImageUri) {
    const oldFiles = [...imageFiles(dir), ...thumbFiles(dir)];
    if (entry.imageUri) {
      // new picture: copy it out of the cache first, delete the old ones after
      const stamp = Date.now();
      const ext = getExtension(entry.imageUri);
      await new File(entry.imageUri).copy(new File(dir, `image-${stamp}.${ext}`));
      await createThumbnail(entry.imageUri, new File(dir, `thumb-${stamp}.jpg`));
    }
    oldFiles.forEach((file) => file.delete());
  }

  updateImageCache(key, previewUri(dir));
  updateStoryCache(key, entry.story.length > 0);
}

// date key -> uri of the newest thumbnail (or the full image if there is none), used for the calendar previews
export function getImageMap(): Record<string, string> {
  if (imageMapCache) return imageMapCache;

  const map: Record<string, string> = {};
  const root = entriesRoot();
  if (root.exists) {
    for (const item of root.list()) {
      if (!(item instanceof Directory)) continue;
      const uri = previewUri(item);
      if (uri) map[item.name] = uri;
    }
  }
  imageMapCache = map;
  return map;
}

// date keys of the days that have a story written
export function getStoryMap(): Record<string, boolean> {
  if (storyMapCache) return storyMapCache;

  const map: Record<string, boolean> = {};
  const root = entriesRoot();
  if (root.exists) {
    for (const item of root.list()) {
      if (!(item instanceof Directory)) continue;
      const storyFile = new File(item, 'story.txt');
      if (storyFile.exists && storyFile.textSync().length > 0) map[item.name] = true;
    }
  }
  storyMapCache = map;
  return map;
}