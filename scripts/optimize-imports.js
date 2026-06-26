#!/usr/bin/env node

/**
 * Import Optimization Script
 *
 * This script analyzes and optimizes imports across the codebase
 * to improve tree shaking and reduce bundle size.
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(PROJECT_ROOT, 'src');

/**
 * Colors for terminal output
 */
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  red: '\x1b[31m',
};

/**
 * Find all TypeScript/JavaScript files
 */
function findAllSourceFiles(dirPath, files = []) {
  try {
    const items = fs.readdirSync(dirPath);

    for (const item of items) {
      const fullPath = path.join(dirPath, item);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory() && !item.startsWith('.')) {
        findAllSourceFiles(fullPath, files);
      } else if (stat.isFile() && /\.(ts|tsx|js|jsx)$/.test(item)) {
        files.push(fullPath);
      }
    }
  } catch (error) {
    // Skip directories that can't be read
  }

  return files;
}

/**
 * Analyze imports in a file
 */
function analyzeFileImports(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');

  const analysis = {
    path: filePath.replace(PROJECT_ROOT, ''),
    imports: {
      static: [],
      dynamic: [],
      sideEffect: [],
      named: [],
      namespace: [],
      default: [],
    },
    issues: [],
    optimizations: [],
  };

  lines.forEach((line, index) => {
    // Static imports
    const staticImport = line.match(/import\s+(?:(\{[^}]+\})|(\*\s+as\s+(\w+))|(\w+))\s+from\s+['"]([^'"]+)['"]/);
    if (staticImport) {
      const [, named, , namespace, defaultImport, source] = staticImport;
      analysis.imports.static.push({
        line: index + 1,
        type: named ? 'named' : namespace ? 'namespace' : 'default',
        source,
        statement: line.trim(),
      });

      // Check for optimization opportunities
      if (source.includes('expo-haptics') && line.includes('*')) {
        analysis.optimizations.push({
          type: 'namespace-to-named',
          line: index + 1,
          suggestion: 'Import specific functions instead of namespace',
          current: line.trim(),
        });
      }

      if (source.includes('expo-video') && line.includes('*')) {
        analysis.optimizations.push({
          type: 'namespace-to-named',
          line: index + 1,
          suggestion: 'Import specific components instead of namespace',
          current: line.trim(),
        });
      }

      if (source.includes('@expo/vector-icons') && line.includes('{')) {
        analysis.optimizations.push({
          type: 'icon-optimization',
          line: index + 1,
          suggestion: 'Only import used icons',
          current: line.trim(),
        });
      }
    }

    // Dynamic imports
    const dynamicImport = line.match(/import\s*\(\s*['"]([^'"]+)['"]\s*\)/);
    if (dynamicImport) {
      analysis.imports.dynamic.push({
        line: index + 1,
        source: dynamicImport[1],
        statement: line.trim(),
      });
    }

    // Side effect imports
    if (line.match(/^import\s+['"][^'"]+['"];?$/)) {
      analysis.imports.sideEffect.push({
        line: index + 1,
        statement: line.trim(),
      });
    }
  });

  return analysis;
}

/**
 * Analyze import patterns across the codebase
 */
function analyzeImportPatterns(files) {
  const patterns = {
    commonImports: {},
    largeImports: [],
    circularImports: [],
    unusedImports: [],
  };

  files.forEach(file => {
    const analysis = analyzeFileImports(file);

    analysis.imports.static.forEach(import_ => {
      // Track common imports
      if (!patterns.commonImports[import_.source]) {
        patterns.commonImports[import_.source] = 0;
      }
      patterns.commonImports[import_.source]++;

      // Track large imports
      if (import_.source.includes('react-native') && import_.type === 'namespace') {
        patterns.largeImports.push({
          file: analysis.path,
          import: import_,
        });
      }
    });
  });

  return patterns;
}

/**
 * Find optimization opportunities
 */
function findOptimizations(files) {
  const optimizations = {
    namespaceToNamed: [],
    iconOptimizations: [],
    componentLazyLoading: [],
    duplicateImports: [],
  };

  files.forEach(file => {
    const analysis = analyzeFileImports(file);

    analysis.optimizations.forEach(opt => {
      switch (opt.type) {
        case 'namespace-to-named':
          optimizations.namespaceToNamed.push({
            file: analysis.path,
            line: opt.line,
            current: opt.current,
            suggestion: opt.suggestion,
          });
          break;

        case 'icon-optimization':
          optimizations.iconOptimizations.push({
            file: analysis.path,
            line: opt.line,
            current: opt.current,
            suggestion: opt.suggestion,
          });
          break;
      }
    });
  });

  return optimizations;
}

/**
 * Generate import optimization report
 */
function generateReport(files) {
  console.log(`\n${colors.cyan}╔════════════════════════════════════════════════════════════╗${colors.reset}`);
  console.log(`${colors.cyan}║           IMPORT OPTIMIZATION ANALYSIS REPORT                  ║${colors.reset}`);
  console.log(`${colors.cyan}╚════════════════════════════════════════════════════════════╝${colors.reset}\n`);

  const importPatterns = analyzeImportPatterns(files);
  const optimizations = findOptimizations(files);

  // Most common imports
  console.log(`${colors.yellow}📦 Most Common Imports:${colors.reset}`);
  const sortedImports = Object.entries(importPatterns.commonImports)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 10);

  sortedImports.forEach(([importPath, count]) => {
    console.log(`   ${importPath}: ${count} files`);
  });

  // Namespace imports that could be optimized
  if (optimizations.namespaceToNamed.length > 0) {
    console.log(`\n${colors.yellow}🔧 Namespace → Named Import Optimizations:${colors.reset}`);
    console.log(`   Found ${optimizations.namespaceToNamed.length} opportunities`);
    optimizations.namespaceToNamed.slice(0, 5).forEach(opt => {
      console.log(`   📄 ${opt.file}:${opt.line}`);
      console.log(`      Current: ${opt.current}`);
      console.log(`      Suggestion: Import specific exports`);
    });
  }

  // Icon optimizations
  if (optimizations.iconOptimizations.length > 0) {
    console.log(`\n${colors.yellow}🎨 Icon Import Optimizations:${colors.reset}`);
    console.log(`   Found ${optimizations.iconOptimizations.length} opportunities`);
  }

  // Lazy loading opportunities
  console.log(`\n${colors.yellow}⚡ Lazy Loading Opportunities:${colors.reset}`);
  const lazyLoadCandidates = files
    .map(file => analyzeFileImports(file))
    .filter(analysis => {
      return analysis.imports.static.some(imp =>
        imp.source.includes('components/Quiz') &&
        !analysis.path.includes('__tests__')
      );
    })
    .slice(0, 10);

  lazyLoadCandidates.forEach(analysis => {
    const quizImports = analysis.imports.static.filter(imp =>
      imp.source.includes('components/Quiz')
    );
    if (quizImports.length > 0) {
      console.log(`   📄 ${analysis.path}`);
      quizImports.forEach(imp => {
        console.log(`      ${imp.source} → Can be lazy loaded`);
      });
    }
  });

  console.log(`\n${colors.green}✅ Analysis complete!${colors.reset}`);
  console.log(`   Total files analyzed: ${files.length}`);
  console.log(`   Optimization opportunities found: ${optimizations.namespaceToNamed.length + optimizations.iconOptimizations.length}\n`);
}

/**
 * Main function
 */
function main() {
  console.log(`\n${colors.cyan}🔍 Analyzing imports for optimization opportunities...${colors.reset}\n`);

  const files = findAllSourceFiles(SRC_DIR);

  if (files.length === 0) {
    console.log(`${colors.yellow}⚠️  No source files found!${colors.reset}\n`);
    return;
  }

  generateReport(files);
}

// Run analysis
main();