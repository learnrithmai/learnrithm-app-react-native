/**
 * Storage Core - State Persistence Infrastructure
 *
 * Provides comprehensive state persistence with:
 * - AsyncStorage integration
 * - State hydration on app startup
 * - Schema migration support
 * - Error recovery and fallbacks
 * - Type-safe storage operations
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, AppStateStatus } from 'react-native';

// Storage version for migration support
export const STORAGE_VERSION = 1;
export const STORAGE_VERSION_KEY = '@storage_version';

// Storage keys for different state slices
export const STORAGE_KEYS = {
  AUTH: '@auth_state',
  ONBOARDING: '@onboarding_state',
  GAMIFICATION: '@gamification_state',
  COURSE_CREATION: '@course_creation_state',
  QUIZ_FLOW: '@quiz_flow_state',
  CONVERSATION: '@conversation_state',
  LANGUAGE: '@language_state',
  QUIZ_PROGRESS: '@quiz_progress_state',
  QUIZ_THEME: '@quiz_theme_state',
} as const;

// Migration history tracking
export const MIGRATION_HISTORY_KEY = '@migration_history';

// Storage error types
export class StorageError extends Error {
  constructor(message: string, public cause?: Error) {
    super(message);
    this.name = 'StorageError';
  }
}

// Migration function type
export type MigrationFunction = (data: any) => any | Promise<any>;

// Migration definition
export interface Migration {
  version: number;
  description: string;
  migrate: MigrationFunction;
}

// Storage metadata
export interface StorageMetadata {
  version: number;
  lastUpdated: string;
  checksum?: string;
}

// Storage entry with metadata
export interface StorageEntry<T> {
  data: T;
  metadata: StorageMetadata;
}

/**
 * Core storage service with persistence, hydration, and migration
 */
export class StorageCore {
  private migrations: Map<string, Migration[]> = new Map();
  private hydrationCallbacks: Map<string, (data: any) => void> = new Map();
  private isHydrated = false;
  private hydrationPromise: Promise<void> | null = null;

  constructor() {
    this.setupAppStateListener();
  }

  /**
   * Register a migration for a specific storage key
   */
  registerMigration(key: string, migration: Migration): void {
    if (!this.migrations.has(key)) {
      this.migrations.set(key, []);
    }
    this.migrations.get(key)!.push(migration);

    // Sort migrations by version
    const migrations = this.migrations.get(key)!;
    migrations.sort((a, b) => a.version - b.version);
  }

  /**
   * Register a hydration callback for a specific storage key
   */
  registerHydrationCallback(key: string, callback: (data: any) => void): void {
    this.hydrationCallbacks.set(key, callback);
  }

  /**
   * Save data to AsyncStorage with metadata
   */
  async save<T>(key: string, data: T): Promise<void> {
    try {
      const entry: StorageEntry<T> = {
        data,
        metadata: {
          version: STORAGE_VERSION,
          lastUpdated: new Date().toISOString(),
        },
      };

      const serialized = JSON.stringify(entry);
      await AsyncStorage.setItem(key, serialized);

      console.log(`[Storage] Saved data for key: ${key}`);
    } catch (error) {
      console.error(`[Storage] Failed to save data for key ${key}:`, error);
      throw new StorageError(`Failed to save data for key: ${key}`, error as Error);
    }
  }

  /**
   * Load data from AsyncStorage with migration support
   */
  async load<T>(key: string): Promise<T | null> {
    try {
      const serialized = await AsyncStorage.getItem(key);

      if (!serialized) {
        console.log(`[Storage] No data found for key: ${key}`);
        return null;
      }

      const entry: StorageEntry<T> = JSON.parse(serialized);

      // Run migrations if needed
      const migratedData = await this.runMigrations(key, entry);

      console.log(`[Storage] Loaded data for key: ${key}`);
      return migratedData.data;
    } catch (error) {
      console.error(`[Storage] Failed to load data for key ${key}:`, error);

      // If parsing fails, try to recover old format
      try {
        return await this.recoverOldData<T>(key);
      } catch (recoveryError) {
        console.error(`[Storage] Failed to recover data for key ${key}:`, recoveryError);
        throw new StorageError(`Failed to load data for key: ${key}`, error as Error);
      }
    }
  }

  /**
   * Delete data from AsyncStorage
   */
  async delete(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
      console.log(`[Storage] Deleted data for key: ${key}`);
    } catch (error) {
      console.error(`[Storage] Failed to delete data for key ${key}:`, error);
      throw new StorageError(`Failed to delete data for key: ${key}`, error as Error);
    }
  }

  /**
   * Clear all storage data (useful for logout)
   */
  async clearAll(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const appKeys = keys.filter(key =>
        key.startsWith('@') &&
        key !== STORAGE_VERSION_KEY &&
        key !== MIGRATION_HISTORY_KEY
      );

      await AsyncStorage.multiRemove(appKeys);
      console.log(`[Storage] Cleared ${appKeys.length} storage keys`);
    } catch (error) {
      console.error('[Storage] Failed to clear storage:', error);
      throw new StorageError('Failed to clear storage', error as Error);
    }
  }

  /**
   * Run migrations for a specific storage key
   */
  private async runMigrations<T>(key: string, entry: StorageEntry<T>): Promise<StorageEntry<T>> {
    const keyMigrations = this.migrations.get(key);

    if (!keyMigrations || keyMigrations.length === 0) {
      return entry;
    }

    const currentVersion = entry.metadata.version;
    const latestVersion = STORAGE_VERSION;

    if (currentVersion >= latestVersion) {
      return entry; // Already up to date
    }

    console.log(`[Storage] Running migrations for ${key}: v${currentVersion} → v${latestVersion}`);

    let data = entry.data;
    const migrationHistory: number[] = [];

    for (const migration of keyMigrations) {
      if (migration.version > currentVersion) {
        try {
          console.log(`[Storage] Applying migration v${migration.version}: ${migration.description}`);
          data = await migration.migrate(data);
          migrationHistory.push(migration.version);
        } catch (error) {
          console.error(`[Storage] Migration v${migration.version} failed:`, error);
          throw new StorageError(`Migration v${migration.version} failed`, error as Error);
        }
      }
    }

    // Update metadata and save migrated data
    const migratedEntry: StorageEntry<T> = {
      data,
      metadata: {
        version: latestVersion,
        lastUpdated: new Date().toISOString(),
      },
    };

    // Save migrated data
    await AsyncStorage.setItem(key, JSON.stringify(migratedEntry));

    // Update migration history
    await this.updateMigrationHistory(key, migrationHistory);

    console.log(`[Storage] Migrations completed for ${key}`);
    return migratedEntry;
  }

  /**
   * Recover old format data (before metadata)
   */
  private async recoverOldData<T>(key: string): Promise<T> {
    try {
      const serialized = await AsyncStorage.getItem(key);
      if (!serialized) {
        throw new Error('No data found');
      }

      // Try to parse as old format (direct data without metadata)
      const data = JSON.parse(serialized);

      // Save in new format
      await this.save(key, data);

      console.log(`[Storage] Recovered old format data for key: ${key}`);
      return data;
    } catch (error) {
      throw new StorageError('Failed to recover old data', error as Error);
    }
  }

  /**
   * Update migration history
   */
  private async updateMigrationHistory(key: string, versions: number[]): Promise<void> {
    try {
      const history = await this.getMigrationHistory();
      history[key] = [...(history[key] || []), ...versions];

      await AsyncStorage.setItem(MIGRATION_HISTORY_KEY, JSON.stringify(history));
    } catch (error) {
      console.error('[Storage] Failed to update migration history:', error);
    }
  }

  /**
   * Get migration history
   */
  private async getMigrationHistory(): Promise<Record<string, number[]>> {
    try {
      const serialized = await AsyncStorage.getItem(MIGRATION_HISTORY_KEY);
      return serialized ? JSON.parse(serialized) : {};
    } catch (error) {
      console.error('[Storage] Failed to get migration history:', error);
      return {};
    }
  }

  /**
   * Hydrate all registered state slices
   */
  async hydrate(): Promise<void> {
    if (this.isHydrated) {
      return;
    }

    if (this.hydrationPromise) {
      return this.hydrationPromise;
    }

    this.hydrationPromise = this.performHydration();

    try {
      await this.hydrationPromise;
      this.isHydrated = true;
    } finally {
      this.hydrationPromise = null;
    }
  }

  /**
   * Perform hydration for all registered callbacks
   */
  private async performHydration(): Promise<void> {
    console.log('[Storage] Starting state hydration...');

    const hydrationPromises = Array.from(this.hydrationCallbacks.entries()).map(
      async ([key, callback]) => {
        try {
          const data = await this.load(key);
          if (data !== null) {
            callback(data);
            console.log(`[Storage] Hydrated state for: ${key}`);
          }
        } catch (error) {
          console.error(`[Storage] Failed to hydrate state for ${key}:`, error);
        }
      }
    );

    await Promise.all(hydrationPromises);
    console.log('[Storage] State hydration completed');
  }

  /**
   * Setup app state listener for automatic persistence
   */
  private setupAppStateListener(): void {
    AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (nextAppState === 'background' || nextAppState === 'inactive') {
        console.log('[Storage] App going to background, persisting state...');
        this.persistAll().catch(error => {
          console.error('[Storage] Failed to persist state on background:', error);
        });
      }
    });
  }

  /**
   * Persist all state (called automatically on app background)
   */
  private async persistAll(): Promise<void> {
    // This will be implemented by specific storage services
    console.log('[Storage] Persisting all state...');
  }

  /**
   * Check if storage is ready
   */
  isReady(): boolean {
    return this.isHydrated;
  }

  /**
   * Get storage info for debugging
   */
  async getStorageInfo(): Promise<{
    keys: string[];
    totalSize: number;
    version: number;
  }> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const appKeys = keys.filter(key => key.startsWith('@'));

      // Calculate approximate size
      let totalSize = 0;
      for (const key of appKeys) {
        const data = await AsyncStorage.getItem(key);
        if (data) {
          totalSize += data.length;
        }
      }

      const versionData = await AsyncStorage.getItem(STORAGE_VERSION_KEY);
      const version = versionData ? parseInt(versionData, 10) : 0;

      return {
        keys: appKeys,
        totalSize,
        version,
      };
    } catch (error) {
      console.error('[Storage] Failed to get storage info:', error);
      return {
        keys: [],
        totalSize: 0,
        version: 0,
      };
    }
  }
}

// Global storage instance
export const storageCore = new StorageCore();

/**
 * Initialize storage system
 */
export async function initializeStorage(): Promise<void> {
  try {
    // Set current storage version
    await AsyncStorage.setItem(STORAGE_VERSION_KEY, STORAGE_VERSION.toString());

    // Hydrate all state
    await storageCore.hydrate();

    console.log('[Storage] Storage system initialized');
  } catch (error) {
    console.error('[Storage] Failed to initialize storage:', error);
    throw new StorageError('Failed to initialize storage', error as Error);
  }
}

/**
 * Reset storage (useful for testing or logout)
 */
export async function resetStorage(): Promise<void> {
  try {
    await storageCore.clearAll();
    await AsyncStorage.setItem(STORAGE_VERSION_KEY, STORAGE_VERSION.toString());
    console.log('[Storage] Storage reset completed');
  } catch (error) {
    console.error('[Storage] Failed to reset storage:', error);
    throw new StorageError('Failed to reset storage', error as Error);
  }
}