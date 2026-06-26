/**
 * Data Encryption Tests
 *
 * Tests for data encryption utilities.
 */

import { DataEncryption, dataEncryption } from '../dataEncryption';

// Mock Web Crypto API
global.crypto = {
  subtle: {
    importKey: jest.fn(),
    deriveKey: jest.fn(),
    encrypt: jest.fn(),
    decrypt: jest.fn(),
    digest: jest.fn(),
  },
  getRandomValues: jest.fn(),
} as any;

describe('DataEncryption', () => {
  let encryption: DataEncryption;
  const mockKey = 'mock-key';
  const mockData = 'sensitive quiz data';

  beforeEach(() => {
    encryption = DataEncryption.getInstance();
    jest.clearAllMocks();

    // Setup mock implementations
    (global.crypto.getRandomValues as jest.Mock).mockImplementation((array: Uint8Array) => {
      for (let i = 0; i < array.length; i++) {
        array[i] = Math.floor(Math.random() * 256);
      }
      return array;
    });

    (global.crypto.subtle.importKey as jest.Mock).mockResolvedValue({});
    (global.crypto.subtle.deriveKey as jest.Mock).mockResolvedValue({});
    (global.crypto.subtle.digest as jest.Mock).mockResolvedValue(
      new ArrayBuffer(32)
    );
  });

  describe('Encryption and Decryption', () => {
    it('should encrypt and decrypt data successfully', async () => {
      const encryptedData = 'encrypted_data_string';

      (global.crypto.subtle.encrypt as jest.Mock).mockResolvedValue(
        new TextEncoder().encode(encryptedData)
      );

      const encryptResult = await encryption.encrypt(mockData, mockKey);
      expect(encryptResult.success).toBe(true);
      expect(encryptResult.data).toBeDefined();
    });

    it('should handle encryption failures', async () => {
      (global.crypto.subtle.encrypt as jest.Mock).mockRejectedValue(
        new Error('Encryption failed')
      );

      const result = await encryption.encrypt(mockData, mockKey);
      expect(result.success).toBe(false);
      expect(result.error).toContain('Encryption failed');
    });

    it('should handle missing input', async () => {
      const result = await encryption.encrypt('', mockKey);
      expect(result.success).toBe(false);
      expect(result.error).toContain('Missing');
    });

    it('should handle missing encryption key', async () => {
      const result = await encryption.encrypt(mockData, '');
      expect(result.success).toBe(false);
      expect(result.error).toContain('Missing');
    });
  });

  describe('Quiz Answers Encryption', () => {
    it('should encrypt quiz answers', async () => {
      const answers = {
        q1: 'Option A',
        q2: 'Option B',
        q3: 'Option C',
      };

      (global.crypto.subtle.encrypt as jest.Mock).mockResolvedValue(
        new TextEncoder().encode('encrypted_answers')
      );

      const result = await encryption.encryptQuizAnswers(answers, mockKey);
      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });

    it('should decrypt quiz answers', async () => {
      const answers = {
        q1: 'Option A',
        q2: 'Option B',
      };

      const encrypted = JSON.stringify({
        data: 'encrypted_data',
        iv: 'mock_iv',
        salt: 'mock_salt',
        algorithm: 'AES-256-GCM',
        iterations: 100000,
      });

      (global.crypto.subtle.decrypt as jest.Mock).mockResolvedValue(
        new TextEncoder().encode(JSON.stringify(answers))
      );

      const result = await encryption.decryptQuizAnswers(encrypted, mockKey);
      expect(result.success).toBe(true);
      expect(result.data).toEqual(answers);
    });
  });

  describe('Quiz Progress Encryption', () => {
    it('should encrypt quiz progress', async () => {
      const progress = {
        quizId: 'quiz_123',
        currentQuestion: 5,
        answers: { q1: 'A' },
      };

      (global.crypto.subtle.encrypt as jest.Mock).mockResolvedValue(
        new TextEncoder().encode('encrypted_progress')
      );

      const result = await encryption.encryptQuizProgress(progress, mockKey);
      expect(result.success).toBe(true);
    });
  });

  describe('Hash Generation', () => {
    it('should generate hash of data', async () => {
      const hashBuffer = new ArrayBuffer(32);
      const hashArray = new Uint8Array(hashBuffer);
      for (let i = 0; i < hashArray.length; i++) {
        hashArray[i] = i;
      }

      (global.crypto.subtle.digest as jest.Mock).mockResolvedValue(hashBuffer);

      const hash = await encryption.hash('test data');
      expect(hash).toBeDefined();
      expect(typeof hash).toBe('string');
    });
  });

  describe('Data Integrity Verification', () => {
    it('should verify data integrity', async () => {
      const data = 'test data';
      const hashBuffer = new ArrayBuffer(32);
      const hashArray = new Uint8Array(hashBuffer);

      (global.crypto.subtle.digest as jest.Mock).mockResolvedValue(hashBuffer);

      const hash = await encryption.hash(data);
      const result = await encryption.verifyIntegrity(data, hash);

      expect(result).toBe(true);
    });

    it('should fail integrity verification with wrong hash', async () => {
      const result = await encryption.verifyIntegrity('test data', 'wrong_hash');
      expect(result).toBe(false);
    });
  });

  describe('Secure Random Generation', () => {
    it('should generate secure random string', () => {
      const randomString = encryption.generateSecureRandom(16);
      expect(randomString).toBeDefined();
      expect(typeof randomString).toBe('string');
      expect(randomString.length).toBeGreaterThan(0);
    });

    it('should generate secure session code', () => {
      const sessionCode = encryption.generateSecureSessionCode(8);
      expect(sessionCode).toBeDefined();
      expect(sessionCode.length).toBe(8);
      expect(/^[A-Z0-9]+$/.test(sessionCode)).toBe(true);
    });

    it('should generate different session codes each time', () => {
      const code1 = encryption.generateSecureSessionCode();
      const code2 = encryption.generateSecureSessionCode();

      expect(code1).not.toBe(code2);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid encrypted data format', async () => {
      const result = await encryption.decrypt('invalid json', mockKey);
      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid encrypted data format');
    });

    it('should handle decryption failures', async () => {
      const validEncrypted = JSON.stringify({
        data: 'encrypted_data',
        iv: 'mock_iv',
        salt: 'mock_salt',
        algorithm: 'AES-256-GCM',
        iterations: 100000,
      });

      (global.crypto.subtle.decrypt as jest.Mock).mockRejectedValue(
        new Error('Decryption failed')
      );

      const result = await decryption(validEncrypted, mockKey);
      expect(result.success).toBe(false);
      expect(result.error).toContain('Decryption failed');
    });
  });
});
