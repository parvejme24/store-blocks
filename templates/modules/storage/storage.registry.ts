import { StorageAdapter } from "../../shared/index.js";

let activeAdapter: StorageAdapter | null = null;

export function registerStorageAdapter(adapter: StorageAdapter): void {
  activeAdapter = adapter;
}

export function tryGetStorageAdapter(): StorageAdapter | null {
  return activeAdapter;
}

export function getStorageAdapter(): StorageAdapter {
  if (!activeAdapter) {
    throw new Error(
      "No StorageAdapter has been registered. Please configure a storage provider in store.config.json"
    );
  }
  return activeAdapter;
}

