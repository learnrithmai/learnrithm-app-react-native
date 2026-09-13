/**
 * Image Cache Utilities
 *
 * Comprehensive image caching and optimization utilities for React Native
 * using expo-image with proper caching strategies, lazy loading, and error handling.
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { View, Text, ActivityIndicator, ImageURISource, Platform } from 'react-native';
import { Image as ExpoImage } from 'expo-image';

/**
 * Image cache configuration
 */
export interface ImageCacheConfig {
  /** Cache expiry time in milliseconds (default: 7 days) */
  cacheExpiry?: number;
  /** Enable disk caching (default: true) */
  enableDiskCache?: boolean;
  /** Enable memory caching (default: true) */
  enableMemoryCache?: boolean;
  /** Image quality for resized images (default: 0.8) */
  quality?: number;
  /** Enable lazy loading (default: true) */
  lazyLoad?: boolean;
  /** Placeholder image source */
  placeholder?: ImageURISource;
  /** Error image source */
  errorImage?: ImageURISource;
}

/**
 * Image loading state
 */
export interface ImageLoadingState {
  isLoading: boolean;
  isError: boolean;
  isSuccess: boolean;
}

/**
 * Default cache configuration
 */
const DEFAULT_CONFIG: ImageCacheConfig = {
  cacheExpiry: 7 * 24 * 60 * 60 * 1000, // 7 days
  enableDiskCache: true,
  enableMemoryCache: true,
  quality: 0.8,
  lazyLoad: true,
};

/**
 * Image cache manager singleton
 */
class ImageCacheManager {
  private cache: Map<string, { timestamp: number; uri: string }> = new Map();
  private prefetchQueue: Set<string> = new Set();
  private config: ImageCacheConfig;

  constructor(config: ImageCacheConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.cleanupExpiredCache();
  }

  /**
   * Generate cache key from URI
   */
  private getCacheKey(uri: string): string {
    return uri.replace(/[^a-zA-Z0-9]/g, '_');
  }

  /**
   * Check if cache entry is expired
   */
  private isExpired(timestamp: number): boolean {
    const expiry = this.config.cacheExpiry || DEFAULT_CONFIG.cacheExpiry!;
    return Date.now() - timestamp > expiry;
  }

  /**
   * Clean up expired cache entries
   */
  private cleanupExpiredCache(): void {
    const now = Date.now();
    for (const [key, value] of this.cache.entries()) {
      if (this.isExpired(value.timestamp)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Add image to cache
   */
  addToCache(uri: string): void {
    const key = this.getCacheKey(uri);
    this.cache.set(key, {
      timestamp: Date.now(),
      uri,
    });
  }

  /**
   * Get cached image URI
   */
  getCached(uri: string): string | null {
    const key = this.getCacheKey(uri);
    const cached = this.cache.get(key);

    if (cached && !this.isExpired(cached.timestamp)) {
      return cached.uri;
    }

    if (cached) {
      this.cache.delete(key);
    }

    return null;
  }

  /**
   * Check if image is cached
   */
  isCached(uri: string): boolean {
    return this.getCached(uri) !== null;
  }

  /**
   * Prefetch image for future use
   */
  async prefetch(uri: string): Promise<boolean> {
    if (this.prefetchQueue.has(uri)) {
      return true;
    }

    this.prefetchQueue.add(uri);

    try {
      await ExpoImage.prefetch(uri);
      this.addToCache(uri);
      return true;
    } catch (error) {
      console.warn('[ImageCache] Failed to prefetch:', uri, error);
      return false;
    } finally {
      this.prefetchQueue.delete(uri);
    }
  }

  /**
   * Prefetch multiple images
   */
  async prefetchMultiple(uris: string[]): Promise<void> {
    await Promise.all(uris.map(uri => this.prefetch(uri)));
  }

  /**
   * Clear all cache
   */
  clearCache(): void {
    this.cache.clear();
    ExpoImage.clearDiskCache();
    ExpoImage.clearMemoryCache();
  }

  /**
   * Clear expired cache entries
   */
  clearExpiredCache(): void {
    this.cleanupExpiredCache();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys()),
    };
  }
}

// Global cache manager instance
const globalCacheManager = new ImageCacheManager();

/**
 * Custom hook for image loading with caching
 */
export function useCachedImage(
  source: ImageURISource | string,
  config: ImageCacheConfig = {}
): { source: ImageURISource; loadingState: ImageLoadingState; retry: () => void } {
  const [loadingState, setLoadingState] = useState<ImageLoadingState>({
    isLoading: true,
    isError: false,
    isSuccess: false,
  });
  const [retryKey, setRetryKey] = useState(0);
  const retryCountRef = useRef(0);
  const maxRetries = 3;

  const uri = typeof source === 'string' ? source : source.uri;
  // Memoize on a STABLE key: callers pass `config` as an inline object, so
  // spreading it fresh every render produced a new `finalConfig` each time —
  // and since it's in the effect's dependency array below, that re-ran the
  // effect (setState → render → new object → …) forever: "Maximum update
  // depth exceeded" whenever CachedAvatar rendered (e.g. Profile).
  const configKey = JSON.stringify(config);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const finalConfig = useMemo(
    () => ({ ...DEFAULT_CONFIG, ...config }),
    [configKey]
  );

  useEffect(() => {
    if (!uri) {
      setLoadingState({
        isLoading: false,
        isError: true,
        isSuccess: false,
      });
      return;
    }

    let isMounted = true;
    setLoadingState({
      isLoading: true,
      isError: false,
      isSuccess: false,
    });

    // Check if already cached
    if (globalCacheManager.isCached(uri)) {
      if (isMounted) {
        setLoadingState({
          isLoading: false,
          isError: false,
          isSuccess: true,
        });
      }
      return;
    }

    // Load image with retry logic
    const loadImage = async (attempt: number = 1) => {
      try {
        await globalCacheManager.prefetch(uri);

        if (isMounted) {
          setLoadingState({
            isLoading: false,
            isError: false,
            isSuccess: true,
          });
          retryCountRef.current = 0;
        }
      } catch (error) {
        console.warn(`[useCachedImage] Failed to load image (attempt ${attempt}/${maxRetries}):`, uri, error);

        if (attempt < maxRetries && isMounted) {
          // Exponential backoff
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
          setTimeout(() => loadImage(attempt + 1), delay);
        } else if (isMounted) {
          setLoadingState({
            isLoading: false,
            isError: true,
            isSuccess: false,
          });
        }
      }
    };

    loadImage();

    return () => {
      isMounted = false;
    };
  }, [uri, retryKey, finalConfig]);

  const retry = () => {
    retryCountRef.current = 0;
    setRetryKey(prev => prev + 1);
  };

  // Build optimized source
  const optimizedSource: ImageURISource = typeof source === 'string'
    ? { uri, cache: finalConfig.enableDiskCache ? 'force-cache' : 'default' }
    : { ...source, cache: finalConfig.enableDiskCache ? 'force-cache' as any : source.cache };

  return {
    source: optimizedSource,
    loadingState,
    retry,
  };
}

/**
 * Custom hook for lazy loading images
 */
export function useLazyImage(
  source: ImageURISource | string,
  config: ImageCacheConfig = {}
): { shouldLoad: boolean; startLoad: () => void; loadingState: ImageLoadingState } {
  const [shouldLoad, setShouldLoad] = useState(!config.lazyLoad);
  const { loadingState } = useCachedImage(shouldLoad ? source : '', config);

  const startLoad = () => {
    if (!shouldLoad) {
      setShouldLoad(true);
    }
  };

  return {
    shouldLoad,
    startLoad,
    loadingState: shouldLoad ? loadingState : { isLoading: false, isError: false, isSuccess: false },
  };
}

/**
 * Optimized Image component with caching and lazy loading
 */
interface OptimizedImageProps {
  source: ImageURISource | string;
  style?: any;
  config?: ImageCacheConfig;
  placeholder?: React.ReactNode;
  errorComponent?: React.ReactNode;
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  onError?: (error: any) => void;
  lazyLoad?: boolean;
  threshold?: number;
  accessibilityLabel?: string;
}

export function OptimizedImage({
  source,
  style,
  config = {},
  placeholder,
  errorComponent,
  onLoadStart,
  onLoadEnd,
  onError,
  lazyLoad = true,
  threshold = 100,
  accessibilityLabel,
}: OptimizedImageProps) {
  const [isVisible, setIsVisible] = useState(false);
  const elementRef = useRef<any>(null);
  const { shouldLoad, startLoad, loadingState } = useLazyImage(source, { ...config, lazyLoad });

  // Intersection Observer for lazy loading
  useEffect(() => {
    if (!lazyLoad) {
      setIsVisible(true);
      return;
    }

    // Simple visibility check (in production, use react-native-intersection-observer)
    const checkVisibility = () => {
      setIsVisible(true);
    };

    // Start loading after threshold delay
    const timer = setTimeout(checkVisibility, threshold);

    return () => clearTimeout(timer);
  }, [lazyLoad, threshold]);

  useEffect(() => {
    if (isVisible && shouldLoad) {
      onLoadStart?.();
    }

    if (loadingState.isSuccess || loadingState.isError) {
      onLoadEnd?.();
    }

    if (loadingState.isError) {
      onError?.(new Error('Failed to load image'));
    }
  }, [isVisible, shouldLoad, loadingState, onLoadStart, onLoadEnd, onError]);

  if (!shouldLoad || loadingState.isLoading) {
    return <>{placeholder || <Placeholder style={style} />}</>;
  }

  if (loadingState.isError) {
    return <>{errorComponent || <ErrorPlaceholder style={style} />}</>;
  }

  return (
    <ExpoImage
      source={typeof source === 'string' ? { uri: source } : source}
      style={style}
      contentFit="cover"
      transition={200}
      ref={elementRef}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

/**
 * Placeholder component for loading images
 */
function Placeholder({ style }: { style?: any }) {
  return (
    <View
      style={[
        {
          backgroundColor: '#f0f0f0',
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <ActivityIndicator size="small" color="#ccc" />
    </View>
  );
}

/**
 * Error placeholder component
 */
function ErrorPlaceholder({ style }: { style?: any }) {
  return (
    <View
      style={[
        {
          backgroundColor: '#ffebee',
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Text style={{ color: '#c62828', fontSize: 12 }}>Failed to load</Text>
    </View>
  );
}

/**
 * Batch prefetch images for better performance
 */
export async function batchPrefetchImages(uris: string[]): Promise<void> {
  await globalCacheManager.prefetchMultiple(uris);
}

/**
 * Clear image cache
 */
export function clearImageCache(): void {
  globalCacheManager.clearCache();
}

/**
 * Get cache statistics
 */
export function getCacheStats(): { size: number; keys: string[] } {
  return globalCacheManager.getCacheStats();
}

/**
 * Generate optimized image URL with quality and size parameters
 */
export function optimizeImageUrl(
  url: string,
  options?: { width?: number; height?: number; quality?: number; format?: 'jpg' | 'png' | 'webp' }
): string {
  if (!url) return url;

  const { width, height, quality = 80, format } = options || {};

  try {
    const urlObj = new URL(url);

    if (width) urlObj.searchParams.set('w', width.toString());
    if (height) urlObj.searchParams.set('h', height.toString());
    if (quality) urlObj.searchParams.set('q', quality.toString());
    if (format) urlObj.searchParams.set('f', format);

    return urlObj.toString();
  } catch {
    // If URL parsing fails, return original
    return url;
  }
}

/**
 * Preload critical images for the app
 */
export async function preloadCriticalImages(): Promise<void> {
  const criticalImages = [
    // Add critical app images here
    // e.g., 'https://cdn.learnrithm.com/logo.png',
  ];

  await batchPrefetchImages(criticalImages);
}

// Export the global cache manager for advanced usage
export { globalCacheManager as imageCacheManager };

// Auto cleanup on app start
if (__DEV__) {
  setInterval(() => {
    globalCacheManager.clearExpiredCache();
  }, 60 * 60 * 1000); // Cleanup every hour in development
}