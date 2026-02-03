#!/usr/bin/env node
// scripts/batch-review.js
// Review multiple test case files at once

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const glob = require('glob');

const args = process.argv.slice(2);

function printUsage() {
  console.log(`
Usage: batch-review.js <pattern> --project <name> [options]

Review multiple test case files matching a glob pattern.

Arguments:
  pattern          Glob pattern for test case files (e.g., "tests/**/*.md")
  --project, -p    Project name (required)
  --output, -o     Output directory for reports (default: ./reports)
  --format, -f     Output format: json|md (default: md)
  --min-score      Minimum acceptable score (default: 0)

Examples:
  batch-review.js "tests/*.md" --project payment
  batch-review.js "tests/**/*.md" -p myapp -o reports -f json
  batch-review.js "tests/*.md" -p myapp --min-score 70
`);
}

// Parse arguments
let pattern = null;
let project = null;
let outputDir = './reports';
let format = 'md';
let minScore = 0;

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  
  if (arg === '--project' || arg === '-p') {
    project = args[++i];
  } else if (arg === '--output' || arg === '-o') {
    outputDir = args[++i];
  } else if (arg === '--format' || arg === '-f') {
    format = args[++i];
  } else if (arg === '--min-score') {
    minScore = parseInt(args[++i]) || 0;
  } else if (arg === '--help' || arg === '-h') {
    printUsage();
    process.exit(0);
  } else if (!pattern) {
    pattern = arg;
  }
}

if (!pattern || !project) {
  printUsage();
  process.exit(1);
}

// Find files
const files = glob.sync(pattern);

if (files.length === 0) {
  console.error(`No files found matching pattern: ${pattern}`);
  process.exit(1);
}

console.log(`📂 Found ${files.length} test case file(s)\n`);

// Create output directory
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

// Review each file
const results = [];
let passed = 0;
let failed = 0;

for (const file of files) {
  console.log(`📝 Reviewing: ${file}`);
  
  try {
    const output = execSync(
      `tc-review review "${file}" --project ${project} --format json`,
      { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] }
    );
    
    const report = JSON.parse(output);
    results.push({
      file,
      score: report.overallScore,
      coverage: report.coverageReport?.coveragePercent || 0,
      gaps: report.gapsFound?.length || 0,
      status: report.overallScore >= minScore ? 'PASS' : 'FAIL'
    });
    
    if (report.overallScore >= minScore) {
      console.log(`   ✅ Score: ${report.overallScore}/100 (PASS)\n`);
      passed++;
    } else {
      console.log(`   ❌ Score: ${report.overallScore}/100 (FAIL, min: ${minScore})\n`);
      failed++;
    }
    
    // Save individual report
    const reportFile = path.join(outputDir, path.basename(file, '.md') + `.${format}`);
    if (format === 'json') {
      fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    } else {
      fs.writeFileSync(reportFile, formatMarkdownReport(report));
    }
    
  } catch (error) {
    console.log(`   ⚠️ Error: ${error.message}\n`);
    results.push({
      file,
      score: 0,
      coverage: 0,
      gaps: 0,
      status: 'ERROR'
    });
    failed++;
  }
}

// Summary
console.log('\n' + '='.repeat(50));
console.log('📊 BATCH REVIEW SUMMARY');
console.log('='.repeat(50));
console.log(`Total files:  ${files.length}`);
console.log(`Passed:       ${passed}`);
console.log(`Failed:       ${failed}`);
console.log(`Pass rate:    ${((passed / files.length) * 100).toFixed(1)}%`);
console.log('='.repeat(50) + '\n');

// Save summary
const summaryFile = path.join(outputDir, `summary.${format}`);
if (format === 'json') {
  fs.writeFileSync(summaryFile, JSON.stringify({
    timestamp: new Date().toISOString(),
    project,
    pattern,
    totalFiles: files.length,
    passed,
    failed,
    passRate: (passed / files.length) * 100,
    results
  }, null, 2));
} else {
  let md = `# Batch Review Summary\n\n`;
  md += `**Date:** ${new Date().toISOString()}\n`;
  md += `**Project:** ${project}\n`;
  md += `**Files:** ${files.length}\n`;
  md += `**Pass Rate:** ${((passed / files.length) * 100).toFixed(1)}%\n\n`;
  md += `| File | Score | Coverage | Gaps | Status |\n`;
  md += `|------|-------|----------|------|--------|\n`;
  for (const r of results) {
    md += `| ${r.file} | ${r.score} | ${r.coverage.toFixed(1)}% | ${r.gaps} | ${r.status} |\n`;
  }
  fs.writeFileSync(summaryFile, md);
}

console.log(`Reports saved to: ${outputDir}/`);

// Exit code based on results
process.exit(failed > 0 ? 1 : 0);

function formatMarkdownReport(report) {
  let md = `# Review Report: ${report.testSuiteFile}\n\n`;
  md += `**Score:** ${report.overallScore}/100\n`;
  md += `**Coverage:** ${report.coverageReport?.coveragePercent?.toFixed(1) || 0}%\n`;
  md += `**Date:** ${report.reviewDate}\n\n`;
  
  if (report.gapsFound?.length > 0) {
    md += `## Missing Scenarios\n`;
    for (const gap of report.gapsFound) {
      md += `- ${gap}\n`;
    }
    md += '\n';
  }
  
  if (report.recommendations?.length > 0) {
    md += `## Recommendations\n`;
    for (const rec of report.recommendations) {
      md += `- ${rec}\n`;
    }
  }
  
  return md;
}
