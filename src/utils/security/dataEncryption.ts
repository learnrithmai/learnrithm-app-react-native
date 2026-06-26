/**
 * Data Encryption Utilities
 *
 * Secure data encryption/decryption for sensitive quiz data:
 * - User answers
 * - Quiz progress
 * - Session codes
 * - API tokens
 *
 * Uses Web Crypto API for client-side encryption.
 */

import { SecurityConfig, EncryptionConfig } from './securityConfig';

export interface EncryptedData {
  data: string;
  iv: string;
  salt: string;
  algorithm: string;
  iterations: number;
}

export interface EncryptionResult {
  success: boolean;
  data?: string;
  error?: string;
}

/**
 * Data Encryption Class
 */
export class DataEncryption {
  private static instance: DataEncryption;
  private config: EncryptionConfig;
  private keyCache: Map<string, CryptoKey> = new Map();

  private constructor() {
    const securityConfig = SecurityConfig.getInstance();
    this.config = securityConfig.getEncryptionConfig();
  }

  public static getInstance(): DataEncryption {
    if (!DataEncryption.instance) {
      DataEncryption.instance = new DataEncryption();
    }
    return DataEncryption.instance;
  }

  /**
   * Generate cryptographic key from password
   */
  private async deriveKey(
    password: string,
    salt: Uint8Array
  ): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const passwordData = encoder.encode(password);

    // Import password as key
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      passwordData,
      'PBKDF2',
      false,
      ['deriveBits', 'deriveKey']
    );

    // Derive encryption key
    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: this.config.iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  /**
   * Generate random salt
   */
  private generateSalt(): Uint8Array {
    const salt = new Uint8Array(this.config.keySize);
    crypto.getRandomValues(salt);
    return salt;
  }

  /**
   * Generate random IV
   */
  private generateIV(): Uint8Array {
    const iv = new Uint8Array(this.config.ivSize);
    crypto.getRandomValues(iv);
    return iv;
  }

  /**
   * Encrypt data
   */
  public async encrypt(
    data: string,
    encryptionKey: string
  ): Promise<EncryptionResult> {
    try {
      if (!data || !encryptionKey) {
        return {
          success: false,
          error: 'Missing data or encryption key',
        };
      }

      // Generate salt and IV
      const salt = this.generateSalt();
      const iv = this.generateIV();

      // Derive key
      const key = await this.deriveKey(encryptionKey, salt);

      // Encode data
      const encoder = new TextEncoder();
      const dataBytes = encoder.encode(data);

      // Encrypt
      const encryptedBytes = await crypto.subtle.encrypt(
        {
          name: 'AES-GCM',
          iv: iv,
        },
        key,
        dataBytes
      );

      // Convert to base64
      const encryptedArray = new Uint8Array(encryptedBytes);
      const encryptedBase64 = this.arrayBufferToBase64(encryptedArray);
      const saltBase64 = this.arrayBufferToBase64(salt);
      const ivBase64 = this.arrayBufferToBase64(iv);

      // Create encrypted data object
      const encryptedData: EncryptedData = {
        data: encryptedBase64,
        iv: ivBase64,
        salt: saltBase64,
        algorithm: this.config.algorithm,
        iterations: this.config.iterations,
      };

      return {
        success: true,
        data: JSON.stringify(encryptedData),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Encryption failed',
      };
    }
  }

  /**
   * Decrypt data
   */
  public async decrypt(
    encryptedData: string,
    encryptionKey: string
  ): Promise<EncryptionResult> {
    try {
      if (!encryptedData || !encryptionKey) {
        return {
          success: false,
          error: 'Missing encrypted data or decryption key',
        };
      }

      // Parse encrypted data
      let parsed: EncryptedData;
      try {
        parsed = JSON.parse(encryptedData);
      } catch (error) {
        return {
          success: false,
          error: 'Invalid encrypted data format',
        };
      }

      // Convert base64 to array buffers
      const encryptedBytes = this.base64ToArrayBuffer(parsed.data);
      const salt = this.base64ToArrayBuffer(parsed.salt);
      const iv = this.base64ToArrayBuffer(parsed.iv);

      // Derive key
      const key = await this.deriveKey(encryptionKey, salt);

      // Decrypt
      const decryptedBytes = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: iv,
        },
        key,
        encryptedBytes
      );

      // Decode data
      const decoder = new TextDecoder();
      const decryptedData = decoder.decode(decryptedBytes);

      return {
        success: true,
        data: decryptedData,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Decryption failed',
      };
    }
  }

  /**
   * Encrypt quiz answers
   */
  public async encryptQuizAnswers(
    answers: Record<string, string>,
    encryptionKey: string
  ): Promise<EncryptionResult> {
    try {
      const answersJson = JSON.stringify(answers);
      return this.encrypt(answersJson, encryptionKey);
    } catch (error) {
      return {
        success: false,
        error: 'Failed to encrypt quiz answers',
      };
    }
  }

  /**
   * Decrypt quiz answers
   */
  public async decryptQuizAnswers(
    encryptedAnswers: string,
    encryptionKey: string
  ): Promise<EncryptionResult> {
    try {
      const result = await this.decrypt(encryptedAnswers, encryptionKey);
      if (!result.success) {
        return result;
      }

      // Parse decrypted JSON
      try {
        const answers = JSON.parse(result.data!);
        return {
          success: true,
          data: answers,
        };
      } catch (error) {
        return {
          success: false,
          error: 'Failed to parse decrypted answers',
        };
      }
    } catch (error) {
      return {
        success: false,
        error: 'Failed to decrypt quiz answers',
      };
    }
  }

  /**
   * Encrypt quiz progress
   */
  public async encryptQuizProgress(
    progress: any,
    encryptionKey: string
  ): Promise<EncryptionResult> {
    try {
      const progressJson = JSON.stringify(progress);
      return this.encrypt(progressJson, encryptionKey);
    } catch (error) {
      return {
        success: false,
        error: 'Failed to encrypt quiz progress',
      };
    }
  }

  /**
   * Decrypt quiz progress
   */
  public async decryptQuizProgress(
    encryptedProgress: string,
    encryptionKey: string
  ): Promise<EncryptionResult> {
    try {
      const result = await this.decrypt(encryptedProgress, encryptionKey);
      if (!result.success) {
        return result;
      }

      // Parse decrypted JSON
      try {
        const progress = JSON.parse(result.data!);
        return {
          success: true,
          data: progress,
        };
      } catch (error) {
        return {
          success: false,
          error: 'Failed to parse decrypted progress',
        };
      }
    } catch (error) {
      return {
        success: false,
        error: 'Failed to decrypt quiz progress',
      };
    }
  }

  /**
   * Generate secure hash of data
   */
  public async hash(data: string): Promise<string> {
    const encoder = new TextEncoder();
    const dataBytes = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBytes);
    const hashArray = new Uint8Array(hashBuffer);
    return this.arrayBufferToBase64(hashArray);
  }

  /**
   * Verify data integrity
   */
  public async verifyIntegrity(
    data: string,
    expectedHash: string
  ): Promise<boolean> {
    const computedHash = await this.hash(data);
    return computedHash === expectedHash;
  }

  /**
   * Convert array buffer to base64
   */
  private arrayBufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  /**
   * Convert base64 to array buffer
   */
  private base64ToArrayBuffer(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  /**
   * Clear key cache
   */
  public clearKeyCache(): void {
    this.keyCache.clear();
  }

  /**
   * Generate secure random string
   */
  public generateSecureRandom(length: number): string {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return this.arrayBufferToBase64(bytes).substring(0, length);
  }

  /**
   * Generate secure session code
   */
  public generateSecureSessionCode(length: number = 8): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);

    let code = '';
    for (let i = 0; i < length; i++) {
      code += chars[bytes[i] % chars.length];
    }

    return code;
  }
}

// Export singleton instance
export const dataEncryption = DataEncryption.getInstance();

// Export convenience functions
export const encrypt = (data: string, key: string) => dataEncryption.encrypt(data, key);

export const decrypt = (encryptedData: string, key: string) => dataEncryption.decrypt(encryptedData, key);

export const encryptQuizAnswers = (answers: Record<string, string>, key: string) =>
  dataEncryption.encryptQuizAnswers(answers, key);

export const decryptQuizAnswers = (encryptedAnswers: string, key: string) =>
  dataEncryption.decryptQuizAnswers(encryptedAnswers, key);

export const encryptQuizProgress = (progress: any, key: string) =>
  dataEncryption.encryptQuizProgress(progress, key);

export const decryptQuizProgress = (encryptedProgress: string, key: string) =>
  dataEncryption.decryptQuizProgress(encryptedProgress, key);

export const hash = (data: string) => dataEncryption.hash(data);

export const verifyIntegrity = (data: string, hash: string) => dataEncryption.verifyIntegrity(data, hash);

export const generateSecureSessionCode = (length?: number) => dataEncryption.generateSecureSessionCode(length);

export default DataEncryption;
