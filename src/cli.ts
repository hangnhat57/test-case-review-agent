#!/usr/bin/env node
// src/cli.ts

import { Command } from 'commander';
import chalk from 'chalk';
import Table from 'cli-table3';
import ora from 'ora';
import * as fs from 'fs';
import { TestCaseReviewAgent } from './agent/review-agent.js';
import { TestCaseParser } from './parsers/testcase-parser.js';
import { ProjectManager } from './project/project-manager.js';
import { RepoLearner } from './project/repo-learner.js';
import { MemoryManager } from './memory/memory-manager.js';
import { loadConfig, createSampleConfig, FullConfig } from './config.js';
import { FullReviewReport } from './types/index.js';

// Load configuration
const CONFIG = loadConfig();

const program = new Command();

program
  .name('tc-review')
  .description('🤖 AI Agent review Test Case Documents (MD) vs Source Code')
  .version('1.0.0');

// ==================== PROJECT COMMANDS ====================

const projectCmd = program.command('project').description('Manage projects');

projectCmd
  .command('create <name>')
  .description('Create a new project')
  .option('-d, --description <desc>', 'Project description')
  .action((name: string, options) => {
    const pm = new ProjectManager(CONFIG.agent.memory.storagePath);
    try {
      const project = pm.createProject(name, options.description);
      console.log(chalk.green(`✅ Project "${project.name}" created (id: ${project.id})`));
    } catch (e) {
      console.error(chalk.red(`Error: ${e instanceof Error ? e.message : e}`));
    }
  });

projectCmd
  .command('list')
  .description('List all projects')
  .action(() => {
    const pm = new ProjectManager(CONFIG.agent.memory.storagePath);
    const projects = pm.listProjects();

    if (projects.length === 0) {
      console.log(chalk.gray('No projects yet. Create one with: tc-review project create <name>'));
      return;
    }

    console.log(chalk.blue.bold('\n📁 Projects\n'));

    const table = new Table({
      head: ['Name', 'Repos', 'Tags', 'Last Updated'],
      colWidths: [20, 8, 25, 22],
    });

    for (const p of projects) {
      table.push([
        p.name,
        p.repos.length.toString(),
        p.tags.join(', ').slice(0, 23) || '-',
        p.updatedAt.toISOString().slice(0, 16),
      ]);
    }

    console.log(table.toString());
  });

projectCmd
  .command('show <name>')
  .description('Show project details')
  .action((name: string) => {
    const pm = new ProjectManager(CONFIG.agent.memory.storagePath);
    const project = pm.getProject(name);

    if (!project) {
      console.error(chalk.red(`Project "${name}" not found`));
      return;
    }

    console.log(chalk.blue.bold(`\n📁 Project: ${project.name}\n`));
    console.log(`ID: ${project.id}`);
    console.log(`Description: ${project.description || '-'}`);
    console.log(`Tags: ${project.tags.join(', ') || '-'}`);
    console.log(`Created: ${project.createdAt.toISOString()}`);
    console.log(`Updated: ${project.updatedAt.toISOString()}`);

    if (project.repos.length > 0) {
      console.log(chalk.bold('\nRepositories:'));
      for (const repo of project.repos) {
        console.log(`  📦 ${repo.url}`);
        console.log(chalk.gray(`     Branch: ${repo.branch}`));
        console.log(chalk.gray(`     Paths: ${repo.paths.join(', ')}`));
        console.log(chalk.gray(`     Last synced: ${repo.lastSynced?.toISOString() || 'never'}`));
      }
    }
  });

projectCmd
  .command('delete <name>')
  .description('Delete a project')
  .action((name: string) => {
    const pm = new ProjectManager(CONFIG.agent.memory.storagePath);
    if (pm.deleteProject(name)) {
      console.log(chalk.green(`✅ Project "${name}" deleted`));
    } else {
      console.error(chalk.red(`Project "${name}" not found`));
    }
  });

projectCmd
  .command('add-repo <project> <repoUrl>')
  .description('Add a repository to project')
  .option('-b, --branch <branch>', 'Branch name', 'main')
  .option('-p, --paths <paths>', 'Paths to include (comma-separated)', 'src/,lib/')
  .action((project: string, repoUrl: string, options) => {
    const pm = new ProjectManager(CONFIG.agent.memory.storagePath);
    try {
      const repo = pm.addRepo(project, repoUrl, {
        branch: options.branch,
        paths: options.paths.split(',').map((p: string) => p.trim()),
      });
      console.log(chalk.green(`✅ Repo added to project "${project}"`));
      console.log(`   URL: ${repo.url}`);
      console.log(`   Branch: ${repo.branch}`);
      console.log(`   Paths: ${repo.paths.join(', ')}`);
    } catch (e) {
      console.error(chalk.red(`Error: ${e instanceof Error ? e.message : e}`));
    }
  });

// ==================== LEARN COMMANDS ====================

program
  .command('learn <project> [repoUrl]')
  .description('Learn source code from project repos')
  .option('--all', 'Learn from all repos')
  .action(async (project: string, repoUrl: string | undefined, options) => {
    const pm = new ProjectManager(CONFIG.agent.memory.storagePath);
    const learner = new RepoLearner(CONFIG.agent, pm);

    const proj = pm.getProject(project);
    if (!proj) {
      console.error(chalk.red(`Project "${project}" not found`));
      return;
    }

    if (proj.repos.length === 0) {
      console.error(chalk.red(`No repos in project. Add one with: tc-review project add-repo ${project} <repoUrl>`));
      return;
    }

    console.log(chalk.blue.bold(`\n🎓 Learning Project: ${proj.name}\n`));

    const spinner = ora('Starting...').start();

    try {
      let knowledge;
      if (repoUrl && !options.all) {
        knowledge = await learner.learnSingleRepo(project, repoUrl, (msg) => {
          spinner.text = msg;
        });
      } else {
        knowledge = await learner.learnProject(project, (msg) => {
          spinner.text = msg;
        });
      }

      spinner.succeed('Learning complete!');

      console.log(chalk.bold('\n📊 Knowledge Summary:'));
      console.log(`  Functions: ${knowledge.functions.length}`);
      console.log(`  Classes: ${knowledge.classes.length}`);
      console.log(`  API Endpoints: ${knowledge.apiEndpoints.length}`);
      console.log(`  Error Types: ${knowledge.errorTypes.length}`);
      console.log(`  Business Rules: ${knowledge.businessRules.length}`);

      const knowledgeFile = pm.getProjectDir(project) + '/KNOWLEDGE.md';
      console.log(chalk.green(`\n✅ Knowledge saved to ${knowledgeFile}`));
    } catch (e) {
      spinner.fail('Learning failed');
      console.error(chalk.red(`Error: ${e instanceof Error ? e.message : e}`));
    }
  });

// ==================== REVIEW COMMANDS ====================

program
  .command('review <testCaseFile> [sourceFiles...]')
  .description('Review test case document')
  .option('-p, --project <name>', 'Use project knowledge')
  .option('-o, --output <file>', 'Output report file')
  .option('-f, --format <format>', 'Output format (json|markdown)', 'markdown')
  .option('-v, --verbose', 'Verbose output')
  .action(async (testCaseFile: string, sourceFiles: string[], options) => {
    console.log(chalk.blue.bold('\n🔍 Test Case Review Agent\n'));
    console.log(`Test Cases: ${chalk.cyan(testCaseFile)}`);
    
    const pm = new ProjectManager(CONFIG.agent.memory.storagePath);
    const learner = new RepoLearner(CONFIG.agent, pm);

    // If project specified, use project knowledge
    let projectKnowledge;
    if (options.project) {
      const proj = pm.getProject(options.project);
      if (!proj) {
        console.error(chalk.red(`Project "${options.project}" not found`));
        return;
      }
      console.log(`Project: ${chalk.cyan(proj.name)}`);
      projectKnowledge = learner.loadKnowledge(options.project);
      console.log(chalk.gray(`  (${projectKnowledge.functions.length} functions, ${projectKnowledge.apiEndpoints.length} endpoints)\n`));
    } else if (sourceFiles.length > 0) {
      console.log(`Source: ${chalk.cyan(sourceFiles.join(', '))}\n`);
    } else {
      console.error(chalk.red('Please specify --project or source files'));
      return;
    }

    const spinner = ora('Initializing agent...').start();

    try {
      const agent = new TestCaseReviewAgent(CONFIG.agent);
      await agent.initialize();

      spinner.text = 'Analyzing...';

      let report: FullReviewReport;
      if (projectKnowledge) {
        report = await agent.reviewWithKnowledge(testCaseFile, projectKnowledge);
        report.projectId = options.project;
      } else {
        report = await agent.review(testCaseFile, sourceFiles);
      }

      spinner.succeed('Review complete!');

      displayReport(report, options.verbose);

      if (options.output) {
        saveReport(report, options.output, options.format);
        console.log(chalk.green(`\n✅ Report saved to ${options.output}`));
      }
    } catch (error) {
      spinner.fail('Review failed');
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : error}`));
      process.exit(1);
    }
  });

// ==================== OTHER COMMANDS ====================

program
  .command('parse <testCaseFile>')
  .description('Parse and display test case document structure')
  .action((testCaseFile: string) => {
    const parser = new TestCaseParser();
    const suite = parser.parseFile(testCaseFile);

    console.log(chalk.blue.bold(`\n📋 Test Suite: ${suite.name}\n`));
    console.log(`File: ${suite.filePath}`);
    console.log(`Test Cases: ${suite.testCases.length}\n`);

    for (const tc of suite.testCases) {
      console.log(chalk.cyan.bold(`${tc.id}: ${tc.title}`));
      console.log(`  Type: ${tc.type} | Priority: ${tc.priority}`);
      
      if (tc.preconditions.length > 0) {
        console.log(chalk.gray('  Preconditions:'));
        tc.preconditions.forEach(p => console.log(chalk.gray(`    - ${p}`)));
      }
      
      console.log(chalk.gray('  Steps:'));
      tc.steps.forEach(s => {
        console.log(chalk.gray(`    ${s.number}. ${s.action}`));
        if (s.expectedResult) console.log(chalk.gray(`       → ${s.expectedResult}`));
      });
      
      console.log(chalk.gray('  Expected Results:'));
      tc.expectedResults.forEach(r => console.log(chalk.gray(`    - ${r}`)));
      console.log('');
    }
  });

program
  .command('suggest <project>')
  .description('Suggest test cases based on project knowledge')
  .option('-t, --tag <tag>', 'Filter by tag')
  .action(async (project: string, options) => {
    const pm = new ProjectManager(CONFIG.agent.memory.storagePath);
    const learner = new RepoLearner(CONFIG.agent, pm);

    const knowledge = learner.loadKnowledge(project);
    if (knowledge.functions.length === 0) {
      console.error(chalk.red(`No knowledge for project "${project}". Run: tc-review learn ${project}`));
      return;
    }

    console.log(chalk.blue.bold('\n💡 Test Case Suggestions\n'));
    console.log(`Project: ${chalk.cyan(project)}\n`);

    let functions = knowledge.functions;
    if (options.tag) {
      functions = functions.filter(f => f.tags.includes(options.tag));
      console.log(chalk.gray(`Filtered by tag: ${options.tag}\n`));
    }

    for (const func of functions.slice(0, 20)) {
      console.log(chalk.cyan.bold(`📌 ${func.name}`));
      console.log(chalk.gray(`   File: ${func.filePath} | Complexity: ${func.complexity}`));
      
      for (const scenario of func.scenarios.slice(0, 5)) {
        const icon = {
          happy_path: '✅',
          error: '❌',
          edge_case: '⚡',
          boundary: '📏',
          validation: '🔍',
        }[scenario.type] || '•';
        
        console.log(`   ${icon} [${scenario.type}] ${scenario.description}`);
      }
      console.log('');
    }

    // Show API endpoints
    if (knowledge.apiEndpoints.length > 0) {
      console.log(chalk.bold('\n🔌 API Endpoints to Test:\n'));
      for (const ep of knowledge.apiEndpoints.slice(0, 15)) {
        console.log(`   ${chalk.yellow(ep.method.padEnd(7))} ${ep.path}`);
      }
    }
  });

program
  .command('history [file]')
  .description('View review history')
  .option('-l, --limit <n>', 'Number of records', '10')
  .action(async (file: string | undefined, options) => {
    const { MemoryManager } = await import('./memory/memory-manager.js');
    const memory = new MemoryManager(CONFIG.agent.memory.storagePath);
    
    const reviews = memory.getReviewHistory(file, parseInt(options.limit));
    
    console.log(chalk.blue.bold('\n📊 Review History\n'));
    
    if (reviews.length === 0) {
      console.log(chalk.gray('No reviews yet'));
      return;
    }

    const table = new Table({
      head: ['Date', 'File', 'Score', 'Coverage'],
      colWidths: [22, 35, 10, 12],
    });

    for (const r of reviews) {
      const scoreColor = r.score >= 70 ? chalk.green : r.score >= 50 ? chalk.yellow : chalk.red;
      table.push([
        r.review_date,
        r.file.slice(-33),
        scoreColor(r.score.toString()),
        `${r.coverage.toFixed(1)}%`,
      ]);
    }

    console.log(table.toString());
  });

program
  .command('gaps')
  .description('View commonly missed scenarios')
  .option('-l, --limit <n>', 'Number of records', '10')
  .action(async (options) => {
    const { MemoryManager } = await import('./memory/memory-manager.js');
    const memory = new MemoryManager(CONFIG.agent.memory.storagePath);
    
    const gaps = memory.getCommonGaps(parseInt(options.limit));
    
    console.log(chalk.blue.bold('\n⚠️ Commonly Missed Scenarios\n'));
    
    if (gaps.length === 0) {
      console.log(chalk.gray('No gaps recorded yet. Run some reviews first.'));
      return;
    }

    for (const gap of gaps) {
      console.log(`${chalk.yellow(`[${gap.count}x]`)} ${gap.description}`);
    }
  });

// ==================== HELPERS ====================

function displayReport(report: FullReviewReport, verbose: boolean): void {
  const scoreColor = report.overallScore >= 70 ? chalk.green
    : report.overallScore >= 50 ? chalk.yellow : chalk.red;

  console.log('\n' + '═'.repeat(60));
  console.log(scoreColor.bold(`\n📊 Overall Score: ${report.overallScore}/100`));
  console.log(`📈 Coverage: ${report.coverageReport.coveragePercent.toFixed(1)}%\n`);
  console.log(report.summary);
  console.log('\n' + '═'.repeat(60));

  const cov = report.coverageReport;
  console.log(chalk.bold('\n📋 Coverage Summary:'));
  console.log(`  Total Scenarios: ${cov.totalScenarios}`);
  console.log(chalk.green(`  ✅ Covered: ${cov.coveredScenarios}`));
  console.log(chalk.red(`  ❌ Missing: ${cov.missingScenarios}`));

  if (report.testCaseReviews.length > 0) {
    console.log(chalk.bold('\n📝 Test Case Reviews:\n'));

    const table = new Table({
      head: ['Test Case', 'Status', 'Score', 'Issues'],
      colWidths: [30, 12, 10, 10],
    });

    for (const tr of report.testCaseReviews) {
      const statusColor = { pass: chalk.green, warning: chalk.yellow, fail: chalk.red, incomplete: chalk.magenta }[tr.status] || chalk.white;
      table.push([tr.testCaseTitle.slice(0, 28), statusColor(tr.status.toUpperCase()), tr.score.toString(), tr.issues.length.toString()]);
    }

    console.log(table.toString());
  }

  if (report.gapsFound.length > 0) {
    console.log(chalk.bold('\n❌ Missing Test Scenarios:'));
    for (const gap of report.gapsFound.slice(0, 10)) {
      console.log(chalk.red(`  • ${gap}`));
    }
  }

  if (report.suggestedTestCases.length > 0) {
    console.log(chalk.bold('\n💡 Suggested Test Cases to Add:\n'));
    for (const tc of report.suggestedTestCases.slice(0, 5)) {
      console.log(chalk.cyan(`  📌 ${tc.title}`));
      console.log(chalk.gray(`     Steps: ${tc.steps.slice(0, 3).join(' → ')}...`));
      console.log(chalk.gray(`     Expected: ${tc.expectedResult}`));
      console.log('');
    }
  }

  if (report.recommendations.length > 0) {
    console.log(chalk.bold('\n📝 Recommendations:'));
    for (const rec of report.recommendations) {
      console.log(chalk.cyan(`  → ${rec}`));
    }
  }
}

function saveReport(report: FullReviewReport, outputPath: string, format: string): void {
  if (format === 'json') {
    fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
  } else {
    fs.writeFileSync(outputPath, reportToMarkdown(report));
  }
}

function reportToMarkdown(report: FullReviewReport): string {
  let md = `# Test Case Review Report\n\n`;
  md += `**File:** ${report.testSuiteFile}\n`;
  if (report.projectId) md += `**Project:** ${report.projectId}\n`;
  md += `**Score:** ${report.overallScore}/100\n`;
  md += `**Coverage:** ${report.coverageReport.coveragePercent.toFixed(1)}%\n`;
  md += `**Date:** ${report.reviewDate.toISOString()}\n\n`;
  md += `## Summary\n${report.summary}\n\n`;

  md += `## Coverage\n| Metric | Value |\n|--------|-------|\n`;
  md += `| Total Scenarios | ${report.coverageReport.totalScenarios} |\n`;
  md += `| Covered | ${report.coverageReport.coveredScenarios} |\n`;
  md += `| Missing | ${report.coverageReport.missingScenarios} |\n\n`;

  if (report.testCaseReviews.length > 0) {
    md += `## Test Case Reviews\n| Test Case | Status | Score |\n|-----------|--------|-------|\n`;
    for (const tr of report.testCaseReviews) {
      md += `| ${tr.testCaseTitle} | ${tr.status} | ${tr.score} |\n`;
    }
    md += '\n';
  }

  if (report.gapsFound.length > 0) {
    md += '## Missing Scenarios\n';
    for (const gap of report.gapsFound) {
      md += `- ${gap}\n`;
    }
    md += '\n';
  }

  if (report.suggestedTestCases.length > 0) {
    md += '## Suggested Test Cases\n';
    for (const tc of report.suggestedTestCases) {
      md += `\n### ${tc.title}\n`;
      md += `**Preconditions:** ${tc.preconditions.join(', ') || 'None'}\n\n`;
      md += `**Steps:**\n`;
      tc.steps.forEach((s, i) => md += `${i + 1}. ${s}\n`);
      md += `\n**Expected:** ${tc.expectedResult}\n`;
    }
    md += '\n';
  }

  md += '## Recommendations\n';
  for (const rec of report.recommendations) {
    md += `- ${rec}\n`;
  }

  return md;
}

// ==================== MEMORY COMMANDS ====================

const memoryCmd = program.command('memory').description('Manage memory (local + remote)');

memoryCmd
  .command('status')
  .description('Show memory status')
  .action(async () => {
    const memory = new MemoryManager(CONFIG.memory);
    await memory.initialize();

    console.log(chalk.blue.bold('\n🧠 Memory Status\n'));

    // Local memory
    console.log(chalk.bold('Local Memory:'));
    console.log(`  Enabled: ${chalk.green('✓')}`);
    console.log(`  Path: ${CONFIG.memory.local.storagePath}`);

    // Remote memory (Dify)
    console.log(chalk.bold('\nRemote Memory (Dify RAG):'));
    if (CONFIG.memory.remote?.enabled) {
      const info = await memory.getRemoteInfo();
      if (info.connected) {
        console.log(`  Status: ${chalk.green('Connected')}`);
        console.log(`  Dataset: ${info.name}`);
        console.log(`  Documents: ${info.documentCount}`);
        console.log(`  Words: ${info.wordCount}`);
      } else {
        console.log(`  Status: ${chalk.red('Disconnected')}`);
      }
    } else {
      console.log(`  Status: ${chalk.gray('Not configured')}`);
      console.log(chalk.gray('  Set DIFY_API_KEY and DIFY_DATASET_ID to enable'));
    }
  });

memoryCmd
  .command('search <project> <query>')
  .description('Search project knowledge')
  .option('--local-only', 'Search only local memory')
  .option('-n, --limit <n>', 'Max results', '10')
  .action(async (project: string, query: string, options) => {
    const memory = new MemoryManager(CONFIG.memory);
    await memory.initialize();

    console.log(chalk.blue.bold(`\n🔍 Searching "${query}" in ${project}\n`));

    const result = await memory.search(project, query, {
      useRemote: !options.localOnly,
      topK: parseInt(options.limit),
    });

    console.log(chalk.gray(`Source: ${result.source}\n`));

    if (result.entries.length === 0) {
      console.log(chalk.gray('No results found'));
      return;
    }

    for (const entry of result.entries) {
      const icon: Record<string, string> = {
        function: '⚙️',
        endpoint: '🔌',
        scenario: '📝',
        business_rule: '📋',
        error_type: '❌',
        gap: '⚠️',
      };

      console.log(`${icon[entry.type] || '•'} [${entry.type}] ${entry.content.slice(0, 100)}...`);
      if (entry.metadata.score) {
        console.log(chalk.gray(`   Score: ${(entry.metadata.score as number).toFixed(3)}`));
      }
      console.log('');
    }
  });

memoryCmd
  .command('sync <project>')
  .description('Sync project knowledge to Dify RAG')
  .action(async (project: string) => {
    if (!CONFIG.memory.remote?.enabled) {
      console.error(chalk.red('Dify RAG not configured. Set DIFY_API_KEY and DIFY_DATASET_ID'));
      return;
    }

    const memory = new MemoryManager(CONFIG.memory);
    const pm = new ProjectManager(CONFIG.memory.local.storagePath);
    const learner = new RepoLearner(CONFIG.agent, pm);

    const knowledge = learner.loadKnowledge(project);
    if (!knowledge) {
      console.error(chalk.red(`No knowledge found for project "${project}". Run: tc-review learn ${project}`));
      return;
    }

    const spinner = ora('Syncing to Dify RAG...').start();

    try {
      await memory.storeProjectKnowledge(project, knowledge);
      spinner.succeed('Sync complete!');
    } catch (e) {
      spinner.fail(`Sync failed: ${e instanceof Error ? e.message : e}`);
    }
  });

// ==================== CONFIG COMMANDS ====================

const configCmd = program.command('config').description('Manage configuration');

configCmd
  .command('show')
  .description('Show current configuration')
  .action(() => {
    console.log(chalk.blue.bold('\n⚙️ Configuration\n'));

    console.log(chalk.bold('LLM:'));
    console.log(`  Provider: ${CONFIG.agent.llm.provider}`);
    console.log(`  Model: ${CONFIG.agent.llm.model}`);
    console.log(`  Temperature: ${CONFIG.agent.llm.temperature}`);

    console.log(chalk.bold('\nMemory:'));
    console.log(`  Local Path: ${CONFIG.memory.local.storagePath}`);
    console.log(`  Dify Enabled: ${CONFIG.memory.remote?.enabled || false}`);
    if (CONFIG.memory.remote?.enabled) {
      console.log(`  Dify URL: ${CONFIG.memory.remote.baseUrl}`);
      console.log(`  Dify Dataset: ${CONFIG.memory.remote.datasetId}`);
    }

    console.log(chalk.bold('\nReview:'));
    console.log(`  Min Coverage: ${CONFIG.agent.review.minCoveragePercent}%`);
    console.log(`  Require Negative Tests: ${CONFIG.agent.review.requireNegativeTests}`);
    console.log(`  Require Boundary Tests: ${CONFIG.agent.review.requireBoundaryTests}`);
  });

configCmd
  .command('init')
  .description('Create sample config file')
  .action(() => {
    const configPath = './config.json';
    if (fs.existsSync(configPath)) {
      console.error(chalk.yellow('config.json already exists'));
      return;
    }

    fs.writeFileSync(configPath, createSampleConfig());
    console.log(chalk.green('✅ Created config.json'));
    console.log(chalk.gray('Edit the file and set your DIFY_API_KEY and DIFY_DATASET_ID'));
  });

configCmd
  .command('env')
  .description('Show environment variable names')
  .action(() => {
    console.log(chalk.blue.bold('\n🔧 Environment Variables\n'));

    console.log(chalk.bold('LLM:'));
    console.log('  ANTHROPIC_API_KEY    - Anthropic API key');
    console.log('  LLM_PROVIDER         - anthropic or openai');
    console.log('  LLM_MODEL            - Model name');
    console.log('  LLM_TEMPERATURE      - Temperature (0-1)');

    console.log(chalk.bold('\nMemory:'));
    console.log('  MEMORY_PATH          - Local memory storage path');
    console.log('  DIFY_ENABLED         - Enable Dify RAG (true/false)');
    console.log('  DIFY_BASE_URL        - Dify API base URL');
    console.log('  DIFY_API_KEY         - Dify API key');
    console.log('  DIFY_DATASET_ID      - Dify dataset/knowledge base ID');

    console.log(chalk.bold('\nExample:'));
    console.log(chalk.gray('  export ANTHROPIC_API_KEY=sk-ant-...'));
    console.log(chalk.gray('  export DIFY_API_KEY=app-...'));
    console.log(chalk.gray('  export DIFY_DATASET_ID=abc123...'));
  });

program.parse();
