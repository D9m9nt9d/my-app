import { resetEntryCaches } from '@/entryStorage';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';

const entriesRoot = () => new Directory(Paths.document, 'entries');

// only these names are accepted from a backup
const DAY_FOLDER = /^\d{4}-\d{2}-\d{2}$/;
const ENTRY_FILE = /^(story\.txt|image-\d+\.\w+|thumb-\d+\.jpg)$/;

export type ImportResult = { added: number; skipped: number };

// zips every day folder and opens the share sheet, returns false if there is nothing to export
export async function exportEntries(): Promise<boolean> {
  const root = entriesRoot();
  if (!root.exists) return false;

  const zip = new JSZip();
  let days = 0;
  for (const dir of root.list()) {
    if (!(dir instanceof Directory) || !DAY_FOLDER.test(dir.name)) continue;
    for (const file of dir.list()) {
      if (!(file instanceof File) || !ENTRY_FILE.test(file.name)) continue;
      zip.file(`${dir.name}/${file.name}`, await file.bytes());
    }
    days++;
  }
  if (days === 0) return false;

  // photos already compressed zip just stores them
  const data = await zip.generateAsync({ type: 'uint8array', compression: 'STORE' });

  const stamp = new Date().toISOString().slice(0, 10);
  const backup = new File(Paths.cache, `date-journal-${stamp}.zip`);
  if (backup.exists) backup.delete();
  backup.create();
  backup.write(data);

  await Sharing.shareAsync(backup.uri, { mimeType: 'application/zip', dialogTitle: 'Export entries' });
  return true;
}

// ignores entrys that already have something, returns null if canceled
export async function importEntries(): Promise<ImportResult | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
    copyToCacheDirectory: true,
  });
  if (picked.canceled) return null;

  const uri = picked.assets[0].uri;
  const response = await fetch(uri);
  const zip = await JSZip.loadAsync(new Uint8Array(await response.arrayBuffer()));

  // group the files by day
  const days: Record<string, { name: string; entry: JSZip.JSZipObject }[]> = {};
  zip.forEach((path, entry) => {
    if (entry.dir) return;
    const [day, name, ...rest] = path.split('/');
    if (rest.length || !DAY_FOLDER.test(day) || !ENTRY_FILE.test(name)) return;
    (days[day] ??= []).push({ name, entry });
  });

  const root = entriesRoot();
  if (!root.exists) root.create();

  let added = 0;
  let skipped = 0;
  for (const [day, files] of Object.entries(days)) {
    const dir = new Directory(root, day);
    if (dir.exists) {
      skipped++;
      continue;
    }
    dir.create();
    for (const { name, entry } of files) {
      const file = new File(dir, name);
      file.create();
      file.write(await entry.async('uint8array'));
    }
    added++;
  }

  try {
    if (uri.startsWith('file://')) new File(uri).delete();
  } catch {
    // cached copy is cleaned up by the system
  }
  resetEntryCaches();
  return { added, skipped };
}