import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';

// One JSON file keeps accounts and contacts together. Never serve this folder.
// Changes are queued so two requests cannot overwrite one another's updates.
export async function openStore(directory) {
  await mkdir(directory, { recursive: true });
  const filename = path.join(directory, 'campusloop.json');
  let data;
  try {
    data = JSON.parse(await readFile(filename, 'utf8'));
    if (!Array.isArray(data.users) || !Array.isArray(data.contacts)) {
      throw new Error('Invalid data file structure');
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error; // Never silently replace damaged data.
    data = { users: [], contacts: [] };
    await writeFile(filename, JSON.stringify(data, null, 2), { mode: 0o600 });
  }

  let queue = Promise.resolve();
  return {
    read() { return structuredClone(data); },
    update(change) {
      const operation = queue.then(async function () {
        const next = structuredClone(data);
        const result = change(next);
        await writeFile(filename + '.tmp', JSON.stringify(next, null, 2), { mode: 0o600 });
        await rename(filename + '.tmp', filename);
        data = next;
        return result;
      });
      queue = operation.catch(function () {});
      return operation;
    }
  };
}
