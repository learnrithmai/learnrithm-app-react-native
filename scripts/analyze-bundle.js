#!/usr/bin/env node

/**
 * Bundle Analysis Script
 *
 * This script analyzes the production bundle and provides detailed
 * information about bundle size, composition, and optimization opportunities.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');
const SRC_DIR = path.join(PROJECT_ROOT, 'src');

/**
 * Color codes for terminal output
 */
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

/**
 * Get directory size recursively
 */
function getDirectorySize(dirPath) {
  let size = 0;

  try {
    const files = fs.readdirSync(dirPath);

    for (const file of files) {
      const filePath = path.join(dirPath, file);
      const stats = fs.statSync(filePath);

      if (stats.isDirectory()) {
        size += getDirectorySize(filePath);
      } else {
        size += stats.size;
      }
    }
  } catch (error) {
    console.warn(`Warning: Could not read directory ${dirPath}`);
  }

  return size;
}

/**
 * Format bytes to human readable format
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';

  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * Analyze source code structure
 */
function analyzeSourceStructure() {
  console.log(`\n${colors.cyan}=== Source Code Structure ===${colors.reset}\n`);

  const analysis = {
    totalFiles: 0,
    totalLines: 0,
    byExtension: {},
    largestFiles: [],
    componentCount: 0,
    testCount: 0,
  };

  function analyzeDirectory(dirPath, maxDepth = 3, currentDepth = 0) {
    if (currentDepth >= maxDepth) return;

    try {
      const files = fs.readdirSync(dirPath);

      for (const file of files) {
        const filePath = path.join(dirPath, file);
        const stats = fs.statSync(filePath);

        if (stats.isDirectory() && !file.startsWith('.') && file !== 'node_modules') {
          analyzeDirectory(filePath, maxDepth, currentDepth + 1);
        } else if (stats.isFile() && /\.(ts|tsx|js|jsx)$/.test(file)) {
          analysis.totalFiles++;

          const content = fs.readFileSync(filePath, 'utf-8');
          const lines = content.split('\n').length;
          analysis.totalLines += lines;

          const ext = path.extname(file);
          analysis.byExtension[ext] = (analysis.byExtension[ext] || 0) + 1;

          // Track largest files
          analysis.largestFiles.push({
            path: filePath.replace(PROJECT_ROOT, ''),
            lines,
            size: stats.size,
          });

          // Count components and tests
          if (file.includes('.test.') || file.includes('.spec.')) {
            analysis.testCount++;
          } else if (/\.(tsx|jsx)$/.test(file)) {
            analysis.componentCount++;
          }
        }
      }
    } catch (error) {
      // Skip directories that can't be read
    }
  }

  analyzeDirectory(SRC_DIR);

  // Sort largest files
  analysis.largestFiles.sort((a, b) => b.lines - a.lines);

  return analysis;
}

/**
 * Find large files in the project
 */
function findLargeFiles() {
  console.log(`\n${colors.cyan}=== Large Files Analysis ===${colors.reset}\n`);

  const largeFiles = [];
  const maxSize = 50 * 1024; // 50KB

  function findFiles(dirPath) {
    try {
      const files = fs.readdirSync(dirPath);

      for (const file of files) {
        const filePath = path.join(dirPath, file);
        const stats = fs.statSync(filePath);

        if (stats.isDirectory() && !file.startsWith('.') && file !== 'node_modules') {
          findFiles(filePath);
        } else if (stats.isFile() && /\.(ts|tsx|js|jsx)$/.test(file)) {
          if (stats.size > maxSize) {
            largeFiles.push({
              path: filePath.replace(PROJECT_ROOT, ''),
              size: stats.size,
            });
          }
        }
      }
    } catch (error) {
      // Skip directories that can't be read
    }
  }

  findFiles(SRC_DIR);

  // Sort by size
  largeFiles.sort((a, b) => b.size - a.size);

  return largeFiles.slice(0, 20); // Top 20
}

/**
 * Analyze dependencies
 */
function analyzeDependencies() {
  console.log(`\n${colors.cyan}=== Dependency Analysis ===${colors.reset}\n`);

  const packageJson = require(path.join(PROJECT_ROOT, 'package.json'));
  const dependencies = packageJson.dependencies || {};
  const devDependencies = packageJson.devDependencies || {};

  return {
    total: Object.keys(dependencies).length,
    devTotal: Object.keys(devDependencies).length,
    heavy: Object.entries(dependencies)
      .filter(([name]) => {
        // Identify potentially heavy packages
        const heavyPackages = [
          'react-native',
          'expo',
          'react-native-katex',
          'react-native-markdown-display',
          'markdown-it',
          'lucide-react-native',
        ];
        return heavyPackages.some(heavy => name.includes(heavy));
      })
      .map(([name, version]) => ({ name, version })),
  };
}

/**
 * Analyze bundle composition
 */
function analyzeBundleComposition() {
  console.log(`\n${colors.cyan}=== Bundle Composition ===${colors.reset}\n`);

  const composition = {
    quizComponents: 0,
    services: 0,
    utils: 0,
    contexts: 0,
    hooks: 0,
    types: 0,
  };

  function analyzeDirectory(dirPath) {
    try {
      const files = fs.readdirSync(dirPath);

      for (const file of files) {
        const filePath = path.join(dirPath, file);
        const stats = fs.statSync(filePath);

        if (stats.isDirectory()) {
          analyzeDirectory(filePath);
        } else if (stats.isFile() && /\.(ts|tsx|js|jsx)$/.test(file)) {
          // Categorize files by directory structure
          if (filePath.includes('components/quiz')) {
            composition.quizComponents++;
          } else if (filePath.includes('services/')) {
            composition.services++;
          } else if (filePath.includes('utils/')) {
            composition.utils++;
          } else if (filePath.includes('context')) {
            composition.contexts++;
          } else if (filePath.includes('hooks/')) {
            composition.hooks++;
          } else if (filePath.includes('types/')) {
            composition.types++;
          }
        }
      }
    } catch (error) {
      // Skip directories that can't be read
    }
  }

  analyzeDirectory(SRC_DIR);

  return composition;
}

/**
 * Calculate optimization potential
 */
function calculateOptimizationPotential(sourceAnalysis) {
  console.log(`\n${colors.cyan}=== Optimization Potential ===${colors.reset}\n`);

  const potential = {
    codeSplitting: 0,
    treeShaking: 0,
    lazyLoading: 0,
    total: 0,
  };

  // Calculate potential based on large files
  sourceAnalysis.largestFiles.slice(0, 10).forEach(file => {
    if (file.lines > 1000) {
      potential.codeSplitting += file.lines * 0.3; // 30% reduction through splitting
    }
    if (file.lines > 500) {
      potential.lazyLoading += file.lines * 0.4; // 40% reduction through lazy loading
    }
  });

  // Tree shaking potential
  potential.treeShaking = sourceAnalysis.totalLines * 0.15; // 15% through tree shaking

  potential.total = potential.codeSplitting + potential.treeShaking + potential.lazyLoading;

  return potential;
}

/**
 * Generate optimization recommendations
 */
function generateRecommendations(analysis) {
  console.log(`\n${colors.cyan}=== Optimization Recommendations ===${colors.reset}\n`);

  const recommendations = [];

  // Check for large files
  const largeFiles = analysis.source.largestFiles.filter(f => f.lines > 1000);
  if (largeFiles.length > 5) {
    recommendations.push({
      priority: 'HIGH',
      category: 'Code Splitting',
      description: `Split ${largeFiles.length} large files (>1000 lines) into smaller modules`,
      impact: 'High',
      effort: 'Medium',
      files: largeFiles.slice(0, 5).map(f => `${f.path} (${f.lines} lines)`),
    });
  }

  // Check for component optimization
  if (analysis.source.componentCount > 50) {
    recommendations.push({
      priority: 'MEDIUM',
      category: 'Component Optimization',
      description: 'Implement React.memo and useMemo for expensive components',
      impact: 'Medium',
      effort: 'Low',
    });
  }

  // Check for lazy loading opportunities
  if (analysis.bundle.quizComponents > 15) {
    recommendations.push({
      priority: 'HIGH',
      category: 'Lazy Loading',
      description: 'Implement dynamic imports for quiz components',
      impact: 'High',
      effort: 'Low',
    });
  }

  // Check dependency optimization
  if (analysis.dependencies.heavy.length > 3) {
    recommendations.push({
      priority: 'MEDIUM',
      category: 'Dependency Optimization',
      description: 'Review and optimize heavy dependencies',
      impact: 'Medium',
      effort: 'Medium',
      packages: analysis.dependencies.heavy.map(d => d.name),
    });
  }

  return recommendations;
}

/**
 * Print analysis results
 */
function printAnalysis(analysis) {
  console.log(`\n${colors.magenta}╔════════════════════════════════════════════════════════════╗${colors.reset}`);
  console.log(`${colors.magenta}║       BUNDLE SIZE OPTIMIZATION ANALYSIS REPORT              ║${colors.reset}`);
  console.log(`${colors.magenta}╚════════════════════════════════════════════════════════════╝${colors.reset}`);

  // Source code statistics
  console.log(`\n${colors.yellow}📊 Source Code Statistics:${colors.reset}`);
  console.log(`   Total Files: ${analysis.source.totalFiles}`);
  console.log(`   Total Lines: ${analysis.source.totalLines.toLocaleString()}`);
  console.log(`   Components: ${analysis.source.componentCount}`);
  console.log(`   Test Files: ${analysis.source.testCount}`);

  // File extension breakdown
  console.log(`\n${colors.yellow}📁 File Extensions:${colors.reset}`);
  Object.entries(analysis.source.byExtension).forEach(([ext, count]) => {
    console.log(`   ${ext}: ${count} files`);
  });

  // Bundle composition
  console.log(`\n${colors.yellow}🧩 Bundle Composition:${colors.reset}`);
  console.log(`   Quiz Components: ${analysis.bundle.quizComponents}`);
  console.log(`   Services: ${analysis.bundle.services}`);
  console.log(`   Utilities: ${analysis.bundle.utils}`);
  console.log(`   Contexts: ${analysis.bundle.contexts}`);
  console.log(`   Hooks: ${analysis.bundle.hooks}`);
  console.log(`   Types: ${analysis.bundle.types}`);

  // Dependencies
  console.log(`\n${colors.yellow}📦 Dependencies:${colors.reset}`);
  console.log(`   Production: ${analysis.dependencies.total}`);
  console.log(`   Development: ${analysis.dependencies.devTotal}`);
  console.log(`   Heavy Packages: ${analysis.dependencies.heavy.length}`);

  // Optimization potential
  console.log(`\n${colors.yellow}🎯 Optimization Potential:${colors.reset}`);
  console.log(`   Code Splitting: ~${Math.round(analysis.optimization.codeSplitting)} lines`);
  console.log(`   Tree Shaking: ~${Math.round(analysis.optimization.treeShaking)} lines`);
  console.log(`   Lazy Loading: ~${Math.round(analysis.optimization.lazyLoading)} lines`);
  console.log(`   ${colors.green}Total Potential: ~${Math.round(analysis.optimization.total)} lines (${Math.round(analysis.optimization.total / analysis.source.totalLines * 100)}% reduction)${colors.reset}`);

  // Largest files
  console.log(`\n${colors.yellow}📏 Largest Files (Top 10):${colors.reset}`);
  analysis.source.largestFiles.slice(0, 10).forEach((file, index) => {
    console.log(`   ${index + 1}. ${file.path}`);
    console.log(`      ${file.lines} lines, ${formatBytes(file.size)}`);
  });

  // Recommendations
  console.log(`\n${colors.yellow}💡 Optimization Recommendations:${colors.reset}`);
  analysis.recommendations.forEach((rec, index) => {
    const priorityColor = rec.priority === 'HIGH' ? colors.red : colors.yellow;
    console.log(`   ${index + 1}. [${priorityColor}${rec.priority}${colors.reset}] ${rec.category}`);
    console.log(`      ${rec.description}`);
    console.log(`      Impact: ${rec.impact}, Effort: ${rec.effort}`);
    if (rec.files) {
      rec.files.forEach(file => console.log(`      - ${file}`));
    }
    if (rec.packages) {
      console.log(`      Packages: ${rec.packages.join(', ')}`);
    }
  });

  console.log(`\n${colors.magenta}════════════════════════════════════════════════════════════${colors.reset}\n`);
}

/**
 * Main analysis function
 */
function main() {
  console.log(`\n${colors.blue}🔍 Analyzing bundle size and optimization opportunities...${colors.reset}`);

  const analysis = {
    source: analyzeSourceStructure(),
    largeFiles: findLargeFiles(),
    dependencies: analyzeDependencies(),
    bundle: analyzeBundleComposition(),
    optimization: calculateOptimizationPotential(analyzeSourceStructure()),
    recommendations: [], // Will be populated below
  };

  analysis.recommendations = generateRecommendations(analysis);

  printAnalysis(analysis);

  // Save analysis to file
  const reportPath = path.join(PROJECT_ROOT, 'BUNDLE_ANALYSIS_REPORT.json');
  fs.writeFileSync(reportPath, JSON.stringify(analysis, null, 2));
  console.log(`${colors.green}✅ Analysis saved to: ${reportPath}${colors.reset}\n`);
}

// Run analysis
main();