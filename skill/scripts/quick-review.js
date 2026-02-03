#!/usr/bin/env node
// scripts/quick-review.js
// Quick review helper - review test case without full project setup

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);

if (args.length < 2) {
  console.log(`
Usage: quick-review.js <testcase.md> <repo-url>

Quick review a test case against a GitHub repo without full project setup.

Example:
  quick-review.js tests/login.md https://github.com/org/auth-service.git
`);
  process.exit(1);
}

const [testcaseFile, repoUrl] = args;

// Validate test case file exists
if (!fs.existsSync(testcaseFile)) {
  console.error(`Error: Test case file not found: ${testcaseFile}`);
  process.exit(1);
}

// Generate temp project name
const projectName = `quick-${Date.now()}`;

try {
  console.log('🚀 Quick Review Starting...\n');

  // Create temp project
  console.log('1️⃣ Creating temporary project...');
  execSync(`tc-review project create ${projectName}`, { stdio: 'inherit' });

  // Add repo
  console.log('\n2️⃣ Adding repository...');
  execSync(`tc-review project add-repo ${projectName} ${repoUrl}`, { stdio: 'inherit' });

  // Learn
  console.log('\n3️⃣ Learning source code...');
  execSync(`tc-review learn ${projectName}`, { stdio: 'inherit' });

  // Review
  console.log('\n4️⃣ Reviewing test case...');
  execSync(`tc-review review ${testcaseFile} --project ${projectName}`, { stdio: 'inherit' });

  // Cleanup
  console.log('\n5️⃣ Cleaning up...');
  execSync(`tc-review project delete ${projectName} --force`, { stdio: 'ignore' });

  console.log('\n✅ Quick review complete!');

} catch (error) {
  console.error('\n❌ Error during quick review:', error.message);
  
  // Cleanup on error
  try {
    execSync(`tc-review project delete ${projectName} --force`, { stdio: 'ignore' });
  } catch {}
  
  process.exit(1);
}
