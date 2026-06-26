/**
 * File Upload Security
 *
 * Comprehensive file upload validation and security for quiz document uploads.
 */

import * as FileSystem from 'expo-file-system';
import { inputSanitizer } from './inputSanitizer';

// Security configuration
interface FileUploadConfig {
  maxFileSize: number;
  allowedExtensions: string[];
  allowedMimeTypes: string[];
  maxFileNameLength: number;
  scanForMaliciousContent: boolean;
  quarantineSuspiciousFiles: boolean;
}

// File validation result
interface FileValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  sanitizedFileName?: string;
  fileSize?: number;
  fileType?: string;
  isSuspicious?: boolean;
}

// File analysis result
interface FileAnalysisResult {
  hasExecutableContent: boolean;
  hasScriptContent: boolean;
  hasEmbeddedLinks: boolean;
  hasMacroContent: boolean;
  suspiciousPatterns: string[];
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * File Upload Security Class
 */
export class FileUploadSecurity {
  private static instance: FileUploadSecurity;
  private config: FileUploadConfig;

  private constructor() {
    this.config = {
      maxFileSize: 10 * 1024 * 1024, // 10MB
      allowedExtensions: ['.pdf', '.doc', '.docx', '.txt', '.rtf'],
      allowedMimeTypes: [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document.template',
        'text/plain',
        'application/rtf',
        'text/rtf'
      ],
      maxFileNameLength: 255,
      scanForMaliciousContent: true,
      quarantineSuspiciousFiles: true
    };
  }

  public static getInstance(): FileUploadSecurity {
    if (!FileUploadSecurity.instance) {
      FileUploadSecurity.instance = new FileUploadSecurity();
    }
    return FileUploadSecurity.instance;
  }

  /**
   * Validate file upload comprehensively
   */
  public async validateFileUpload(file: {
    uri: string;
    name: string;
    mimeType?: string;
    size?: number;
  }): Promise<FileValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    let sanitizedFileName = file.name;
    let fileSize = file.size;
    let fileType = file.mimeType;
    let isSuspicious = false;

    // 1. Filename validation and sanitization
    const filenameValidation = this.validateFileName(file.name);
    if (!filenameValidation.isValid) {
      errors.push(...filenameValidation.errors);
    } else {
      sanitizedFileName = filenameValidation.sanitizedName!;
      warnings.push(...filenameValidation.warnings);
    }

    // 2. File extension validation
    const extensionValidation = this.validateFileExtension(file.name);
    if (!extensionValidation.isValid) {
      errors.push(...extensionValidation.errors);
    }

    // 3. File size validation
    if (!fileSize) {
      try {
        const fileInfo = await FileSystem.getInfoAsync(file.uri);
        if (fileInfo.exists && fileInfo.size) {
          fileSize = fileInfo.size;
        }
      } catch (error) {
        errors.push('Unable to determine file size');
      }
    }

    if (fileSize) {
      const sizeValidation = this.validateFileSize(fileSize);
      if (!sizeValidation.isValid) {
        errors.push(...sizeValidation.errors);
      }
    }

    // 4. MIME type validation
    if (fileType) {
      const mimeValidation = this.validateMimeType(fileType);
      if (!mimeValidation.isValid) {
        errors.push(...mimeValidation.errors);
        warnings.push('MIME type does not match file extension');
      }
    }

    // 5. Content security analysis
    if (this.config.scanForMaliciousContent && fileSize && fileSize < 5 * 1024 * 1024) {
      // Only scan files under 5MB
      try {
        const analysis = await this.analyzeFileContent(file.uri, file.name);
        if (analysis.riskLevel === 'high' || analysis.riskLevel === 'critical') {
          errors.push('File contains potentially malicious content');
          isSuspicious = true;
        } else if (analysis.riskLevel === 'medium') {
          warnings.push('File contains suspicious patterns');
        }

        if (analysis.suspiciousPatterns.length > 0) {
          warnings.push(`Suspicious patterns detected: ${analysis.suspiciousPatterns.join(', ')}`);
        }
      } catch (error) {
        warnings.push('Unable to scan file content');
      }
    }

    // 6. Path traversal validation
    if (this.containsPathTraversal(file.uri)) {
      errors.push('File URI contains path traversal patterns');
    }

    // 7. Double extension validation
    if (this.hasDoubleExtension(sanitizedFileName)) {
      errors.push('File name contains double extension (possible obfuscation)');
      isSuspicious = true;
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      sanitizedFileName,
      fileSize,
      fileType,
      isSuspicious
    };
  }

  /**
   * Validate file name
   */
  private validateFileName(fileName: string): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
    sanitizedName?: string;
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check length
    if (fileName.length > this.config.maxFileNameLength) {
      errors.push(`File name exceeds maximum length of ${this.config.maxFileNameLength}`);
    }

    // Check for null bytes
    if (fileName.includes('\0')) {
      errors.push('File name contains null bytes');
    }

    // Check for invalid characters
    const invalidChars = /[<>:"|?*]/g;
    if (invalidChars.test(fileName)) {
      errors.push('File name contains invalid characters');
    }

    // Check for suspicious patterns
    const suspiciousPatterns = [
      /\.(exe|dll|bat|cmd|sh|ps1|vbs|js)$/i,
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i,
      /^\./.test(fileName) // Hidden files
    ];

    if (suspiciousPatterns[0].test(fileName)) {
      errors.push('File name indicates executable or script file');
    }
    if (suspiciousPatterns[1].test(fileName)) {
      errors.push('File name is a reserved device name');
    }
    if (suspiciousPatterns[2].test(fileName)) {
      warnings.push('Hidden file detected');
    }

    // Sanitize filename
    let sanitizedName = fileName
      .replace(/[<>:"|?*]/g, '_')
      .replace(/\s+/g, '_')
      .replace(/[^\w\s.-]/g, '');

    // Ensure filename is not empty after sanitization
    if (!sanitizedName) {
      sanitizedName = 'document';
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      sanitizedName: sanitizedName
    };
  }

  /**
   * Validate file extension
   */
  private validateFileExtension(fileName: string): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];
    const extension = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();

    if (!this.config.allowedExtensions.includes(extension)) {
      errors.push(`File extension '${extension}' is not allowed. Allowed: ${this.config.allowedExtensions.join(', ')}`);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate file size
   */
  private validateFileSize(fileSize: number): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (fileSize > this.config.maxFileSize) {
      errors.push(`File size (${(fileSize / 1024 / 1024).toFixed(2)}MB) exceeds maximum allowed size (${(this.config.maxFileSize / 1024 / 1024).toFixed(2)}MB)`);
    }

    if (fileSize === 0) {
      errors.push('File is empty');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate MIME type
   */
  private validateMimeType(mimeType: string): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (!this.config.allowedMimeTypes.includes(mimeType)) {
      errors.push(`MIME type '${mimeType}' is not allowed. Allowed: ${this.config.allowedMimeTypes.join(', ')}`);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Check for path traversal
   */
  private containsPathTraversal(uri: string): boolean {
    const pathTraversalPatterns = [
      /\.\.\//,
      /\.\.\\/,
      /%2e%2e%2f/i,
      /%2e%2e%5c/i,
      /\.\.\./,
      /~\//,
      /\.\.\\.\./
    ];

    return pathTraversalPatterns.some(pattern => pattern.test(uri));
  }

  /**
   * Check for double extension
   */
  private hasDoubleExtension(fileName: string): boolean {
    const matches = fileName.match(/\./g);
    return matches && matches.length > 1;
  }

  /**
   * Analyze file content for malicious patterns
   */
  private async analyzeFileContent(
    uri: string,
    fileName: string
  ): Promise<FileAnalysisResult> {
    const result: FileAnalysisResult = {
      hasExecutableContent: false,
      hasScriptContent: false,
      hasEmbeddedLinks: false,
      hasMacroContent: false,
      suspiciousPatterns: [],
      riskLevel: 'low'
    };

    try {
      // Read file content (limit to 1MB for security)
      const content = await FileSystem.readAsStringAsync(uri, {
        encoding: 'utf8',
        maxLength: 1024 * 1024 // 1MB
      });

      // Check for executable content
      const executablePatterns = [
        /MZ\x90\x00/, // PE header
        /\x7fELF/, // ELF header
        /cafebabe|feedface/i, // Mach-O header
        /<\?php/i,
        /<%.*%>/,
        /#!\/(?:usr\/bin|bin)\//
      ];

      result.hasExecutableContent = executablePatterns.some(pattern => pattern.test(content));

      // Check for script content
      const scriptPatterns = [
        /<script[^>]*>/i,
        /javascript:/i,
        /on\w+\s*=/i,
        /eval\s*\(/i,
        /document\.write/i,
        /\.exec\s*\(/i
      ];

      result.hasScriptContent = scriptPatterns.some(pattern => pattern.test(content));

      // Check for embedded links
      const linkPatterns = [
        /https?:\/\/[^\s<>"]+/,
        /www\.[^\s<>"]+/,
        /ftp:\/\/[^\s<>"]+/
      ];

      const links = content.match(linkPatterns[0]) || [];
      result.hasEmbeddedLinks = links.length > 5; // More than 5 links is suspicious

      // Check for macro content
      const macroPatterns = [
        /AutoOpen/i,
        /Document_Open/i,
        /Workbook_Open/i,
        /Sub\s+\w+\s*\(/i,
        /Function\s+\w+\s*\(/i,
        /Application\.Run/i
      ];

      result.hasMacroContent = macroPatterns.some(pattern => pattern.test(content));

      // Collect suspicious patterns
      if (result.hasExecutableContent) {
        result.suspiciousPatterns.push('executable_content');
      }
      if (result.hasScriptContent) {
        result.suspiciousPatterns.push('script_content');
      }
      if (result.hasEmbeddedLinks) {
        result.suspiciousPatterns.push('excessive_links');
      }
      if (result.hasMacroContent) {
        result.suspiciousPatterns.push('macro_content');
      }

      // Calculate risk level
      const suspiciousCount = result.suspiciousPatterns.length;
      if (suspiciousCount >= 3 || result.hasExecutableContent) {
        result.riskLevel = 'critical';
      } else if (suspiciousCount >= 2) {
        result.riskLevel = 'high';
      } else if (suspiciousCount >= 1) {
        result.riskLevel = 'medium';
      }

    } catch (error) {
      // If we can't read the file, assume it's binary
      result.suspiciousPatterns.push('unreadable_content');
      result.riskLevel = 'medium';
    }

    return result;
  }

  /**
   * Generate safe file name for storage
   */
  public generateSafeFileName(originalName: string, userId?: string): string {
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 8);
    const sanitizedName = this.validateFileName(originalName).sanitizedName || 'document';
    const extension = sanitizedName.substring(sanitizedName.lastIndexOf('.'));

    return `${userId || 'user'}_${timestamp}_${randomString}${extension}`;
  }

  /**
   * Check if file should be quarantined
   */
  public shouldQuarantineFile(validationResult: FileValidationResult): boolean {
    return this.config.quarantineSuspiciousFiles &&
      (validationResult.isSuspicious || validationResult.errors.length > 0);
  }

  /**
   * Update security configuration
   */
  public updateConfig(config: Partial<FileUploadConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  public getConfig(): FileUploadConfig {
    return { ...this.config };
  }
}

// Export singleton instance
export const fileUploadSecurity = FileUploadSecurity.getInstance();

// Export convenience functions
export const validateFileUpload = (file: {
  uri: string;
  name: string;
  mimeType?: string;
  size?: number;
}) => fileUploadSecurity.validateFileUpload(file);

export const generateSafeFileName = (originalName: string, userId?: string) =>
  fileUploadSecurity.generateSafeFileName(originalName, userId);

export const shouldQuarantineFile = (validationResult: any) =>
  fileUploadSecurity.shouldQuarantineFile(validationResult);

export default FileUploadSecurity;