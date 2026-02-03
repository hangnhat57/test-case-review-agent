// src/project/repo-learner.ts
// Clone remote repos and learn code structure

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { ProjectManager } from './project-manager.js';
import { CodeParser } from '../parsers/code-parser.js';
import { LLMClient } from '../llm/client.js';
import {
  Project,
  ProjectRepo,
  ProjectKnowledge,
  LearnedFunction,
  LearnedClass,
  LearnedScenario,
  ApiEndpoint,
  AgentConfig,
} from '../types/index.js';

export class RepoLearner {
  private projectManager: ProjectManager;
  private codeParser: CodeParser;
  private llm: LLMClient;
  private config: AgentConfig;

  constructor(config: AgentConfig, projectManager: ProjectManager) {
    this.config = config;
    this.projectManager = projectManager;
    this.codeParser = new CodeParser();
    this.llm = new LLMClient({
      provider: config.llm.provider,
      model: config.llm.model,
      temperature: config.llm.temperature,
      maxTokens: config.llm.maxTokens,
    });
  }

  async learnProject(projectId: string, onProgress?: (msg: string) => void): Promise<ProjectKnowledge> {
    const project = this.projectManager.getProject(projectId);
    if (!project) {
      throw new Error(`Project "${projectId}" not found`);
    }

    const knowledge: ProjectKnowledge = {
      projectId,
      functions: [],
      classes: [],
      businessRules: [],
      errorTypes: [],
      validations: [],
      apiEndpoints: [],
    };

    for (const repo of project.repos) {
      onProgress?.(`Learning from ${repo.url}...`);
      
      // Clone or pull repo
      const repoDir = await this.syncRepo(projectId, repo, onProgress);
      
      // Learn from repo
      const repoKnowledge = await this.learnRepo(repo, repoDir, onProgress);
      
      // Merge knowledge
      knowledge.functions.push(...repoKnowledge.functions);
      knowledge.classes.push(...repoKnowledge.classes);
      knowledge.businessRules.push(...repoKnowledge.businessRules);
      knowledge.errorTypes.push(...repoKnowledge.errorTypes);
      knowledge.validations.push(...repoKnowledge.validations);
      knowledge.apiEndpoints.push(...repoKnowledge.apiEndpoints);

      // Update sync time
      this.projectManager.updateRepoSynced(projectId, repo.url);
    }

    // Save knowledge
    this.saveKnowledge(projectId, knowledge);

    // Generate summary with LLM
    await this.generateSummary(projectId, knowledge, onProgress);

    return knowledge;
  }

  async learnSingleRepo(projectId: string, repoUrl: string, onProgress?: (msg: string) => void): Promise<ProjectKnowledge> {
    const project = this.projectManager.getProject(projectId);
    if (!project) {
      throw new Error(`Project "${projectId}" not found`);
    }

    const repo = project.repos.find(r => r.url === repoUrl);
    if (!repo) {
      throw new Error(`Repo "${repoUrl}" not found in project`);
    }

    // Load existing knowledge
    let knowledge = this.loadKnowledge(projectId);
    
    // Remove old data from this repo
    knowledge.functions = knowledge.functions.filter(f => f.repoUrl !== repoUrl);
    knowledge.classes = knowledge.classes.filter(c => c.repoUrl !== repoUrl);

    // Sync and learn
    const repoDir = await this.syncRepo(projectId, repo, onProgress);
    const repoKnowledge = await this.learnRepo(repo, repoDir, onProgress);

    // Merge
    knowledge.functions.push(...repoKnowledge.functions);
    knowledge.classes.push(...repoKnowledge.classes);
    knowledge.businessRules.push(...repoKnowledge.businessRules);
    knowledge.errorTypes.push(...new Set([...knowledge.errorTypes, ...repoKnowledge.errorTypes]));
    knowledge.validations.push(...repoKnowledge.validations);
    knowledge.apiEndpoints.push(...repoKnowledge.apiEndpoints);

    // Update sync time
    this.projectManager.updateRepoSynced(projectId, repoUrl);
    
    // Save
    this.saveKnowledge(projectId, knowledge);

    return knowledge;
  }

  private async syncRepo(projectId: string, repo: ProjectRepo, onProgress?: (msg: string) => void): Promise<string> {
    const repoDir = this.projectManager.getRepoDir(projectId, repo.url);
    
    if (fs.existsSync(path.join(repoDir, '.git'))) {
      // Pull latest
      onProgress?.(`Pulling latest from ${repo.branch}...`);
      try {
        execSync(`git -C "${repoDir}" fetch origin && git -C "${repoDir}" checkout ${repo.branch} && git -C "${repoDir}" pull origin ${repo.branch}`, {
          stdio: 'pipe',
        });
      } catch (e) {
        onProgress?.(`Warning: Could not pull, using existing code`);
      }
    } else {
      // Clone
      onProgress?.(`Cloning ${repo.url}...`);
      fs.mkdirSync(path.dirname(repoDir), { recursive: true });
      execSync(`git clone --branch ${repo.branch} --depth 1 "${repo.url}" "${repoDir}"`, {
        stdio: 'pipe',
      });
    }

    return repoDir;
  }

  private async learnRepo(
    repo: ProjectRepo,
    repoDir: string,
    onProgress?: (msg: string) => void
  ): Promise<ProjectKnowledge> {
    const knowledge: ProjectKnowledge = {
      projectId: '',
      functions: [],
      classes: [],
      businessRules: [],
      errorTypes: [],
      validations: [],
      apiEndpoints: [],
    };

    // Find all source files
    const files = this.findSourceFiles(repoDir, repo.paths, repo.exclude);
    onProgress?.(`Found ${files.length} source files`);

    for (const file of files) {
      try {
        const codePaths = this.codeParser.parseFile(file);
        const relativePath = path.relative(repoDir, file);

        for (const cp of codePaths) {
          // Extract function
          const func: LearnedFunction = {
            name: cp.function,
            filePath: relativePath,
            repoUrl: repo.url,
            signature: this.buildSignature(cp),
            parameters: [],
            scenarios: cp.scenarios.map(s => ({
              ...s,
              codeReference: `${relativePath}:${s.codeReference.split(':')[1]}`,
            })),
            complexity: cp.complexity,
            tags: this.inferTags(cp.function, relativePath),
          };

          knowledge.functions.push(func);

          // Collect error types
          for (const err of cp.errorHandling) {
            if (!knowledge.errorTypes.includes(err.errorType)) {
              knowledge.errorTypes.push(err.errorType);
            }
          }

          // Collect validations
          for (const val of cp.validations) {
            knowledge.validations.push({
              field: val.field,
              rule: val.rule,
              lineNumber: val.lineNumber,
            } as any);
          }
        }

        // Detect API endpoints
        const endpoints = this.detectApiEndpoints(file, relativePath);
        knowledge.apiEndpoints.push(...endpoints);
      } catch (e) {
        // Skip unparseable files
      }
    }

    onProgress?.(`Learned ${knowledge.functions.length} functions, ${knowledge.apiEndpoints.length} endpoints`);

    return knowledge;
  }

  private findSourceFiles(dir: string, include: string[], exclude: string[]): string[] {
    const files: string[] = [];
    const extensions = ['.py', '.ts', '.tsx', '.js', '.jsx', '.java', '.go', '.rs'];

    const walk = (currentDir: string) => {
      const items = fs.readdirSync(currentDir);

      for (const item of items) {
        const fullPath = path.join(currentDir, item);
        const relativePath = path.relative(dir, fullPath);

        // Check exclude
        if (exclude.some(ex => relativePath.startsWith(ex.replace(/\/$/, '')) || item === ex)) {
          continue;
        }

        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          // Check if in include paths
          const shouldInclude = include.length === 0 || include.some(inc => 
            relativePath.startsWith(inc.replace(/\/$/, '')) || inc.startsWith(relativePath)
          );
          if (shouldInclude) {
            walk(fullPath);
          }
        } else if (stat.isFile()) {
          const ext = path.extname(item);
          if (extensions.includes(ext)) {
            // Check include paths
            const shouldInclude = include.length === 0 || include.some(inc =>
              relativePath.startsWith(inc.replace(/\/$/, ''))
            );
            if (shouldInclude) {
              files.push(fullPath);
            }
          }
        }
      }
    };

    walk(dir);
    return files;
  }

  private buildSignature(cp: { function: string; branches: { condition: string }[] }): string {
    return `${cp.function}()`;
  }

  private inferTags(funcName: string, filePath: string): string[] {
    const tags: string[] = [];
    const lower = (funcName + filePath).toLowerCase();

    if (lower.includes('auth') || lower.includes('login') || lower.includes('password')) {
      tags.push('authentication');
    }
    if (lower.includes('payment') || lower.includes('checkout') || lower.includes('order')) {
      tags.push('payment');
    }
    if (lower.includes('user') || lower.includes('account') || lower.includes('profile')) {
      tags.push('user');
    }
    if (lower.includes('api') || lower.includes('handler') || lower.includes('controller')) {
      tags.push('api');
    }
    if (lower.includes('test')) {
      tags.push('test');
    }

    return tags;
  }

  private detectApiEndpoints(filePath: string, relativePath: string): ApiEndpoint[] {
    const endpoints: ApiEndpoint[] = [];
    const content = fs.readFileSync(filePath, 'utf-8');

    // Express/Fastify style: app.get('/path', handler)
    const expressRegex = /(?:app|router)\.(get|post|put|patch|delete)\s*\(\s*['"]([^'"]+)['"]/gi;
    let match;
    while ((match = expressRegex.exec(content)) !== null) {
      endpoints.push({
        method: match[1].toUpperCase(),
        path: match[2],
        handler: 'anonymous',
        filePath: relativePath,
        parameters: [],
        responses: [],
      });
    }

    // Flask style: @app.route('/path')
    const flaskRegex = /@(?:app|bp)\.route\s*\(\s*['"]([^'"]+)['"](?:.*methods\s*=\s*\[([^\]]+)\])?/gi;
    while ((match = flaskRegex.exec(content)) !== null) {
      const methods = match[2]?.replace(/['"]/g, '').split(',').map(m => m.trim()) || ['GET'];
      for (const method of methods) {
        endpoints.push({
          method: method.toUpperCase(),
          path: match[1],
          handler: 'decorator',
          filePath: relativePath,
          parameters: [],
          responses: [],
        });
      }
    }

    // FastAPI style: @app.get('/path')
    const fastapiRegex = /@(?:app|router)\.(get|post|put|patch|delete)\s*\(\s*['"]([^'"]+)['"]/gi;
    while ((match = fastapiRegex.exec(content)) !== null) {
      endpoints.push({
        method: match[1].toUpperCase(),
        path: match[2],
        handler: 'decorator',
        filePath: relativePath,
        parameters: [],
        responses: [],
      });
    }

    return endpoints;
  }

  private saveKnowledge(projectId: string, knowledge: ProjectKnowledge): void {
    const filePath = this.projectManager.getKnowledgeFile(projectId);
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(knowledge, null, 2));

    // Also save as markdown for readability
    this.saveKnowledgeMarkdown(projectId, knowledge);
  }

  loadKnowledge(projectId: string): ProjectKnowledge {
    const filePath = this.projectManager.getKnowledgeFile(projectId);
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch {
      return {
        projectId,
        functions: [],
        classes: [],
        businessRules: [],
        errorTypes: [],
        validations: [],
        apiEndpoints: [],
      };
    }
  }

  private saveKnowledgeMarkdown(projectId: string, knowledge: ProjectKnowledge): void {
    const projectDir = this.projectManager.getProjectDir(projectId);
    let md = `# Project Knowledge: ${projectId}\n\n`;
    md += `Generated: ${new Date().toISOString()}\n\n`;

    // Summary
    md += `## Summary\n`;
    md += `- Functions: ${knowledge.functions.length}\n`;
    md += `- Classes: ${knowledge.classes.length}\n`;
    md += `- API Endpoints: ${knowledge.apiEndpoints.length}\n`;
    md += `- Error Types: ${knowledge.errorTypes.length}\n\n`;

    // API Endpoints
    if (knowledge.apiEndpoints.length > 0) {
      md += `## API Endpoints\n\n`;
      md += `| Method | Path | File |\n|--------|------|------|\n`;
      for (const ep of knowledge.apiEndpoints) {
        md += `| ${ep.method} | ${ep.path} | ${ep.filePath} |\n`;
      }
      md += '\n';
    }

    // Error Types
    if (knowledge.errorTypes.length > 0) {
      md += `## Error Types\n\n`;
      for (const err of knowledge.errorTypes) {
        md += `- ${err}\n`;
      }
      md += '\n';
    }

    // Functions by tag
    const byTag = new Map<string, LearnedFunction[]>();
    for (const func of knowledge.functions) {
      for (const tag of func.tags.length > 0 ? func.tags : ['other']) {
        if (!byTag.has(tag)) byTag.set(tag, []);
        byTag.get(tag)!.push(func);
      }
    }

    md += `## Functions by Category\n\n`;
    for (const [tag, funcs] of byTag) {
      md += `### ${tag}\n\n`;
      for (const func of funcs.slice(0, 20)) {
        md += `#### ${func.name}\n`;
        md += `- File: ${func.filePath}\n`;
        md += `- Complexity: ${func.complexity}\n`;
        md += `- Scenarios: ${func.scenarios.length}\n`;
        for (const s of func.scenarios.slice(0, 5)) {
          md += `  - [${s.type}] ${s.description}\n`;
        }
        md += '\n';
      }
    }

    fs.writeFileSync(path.join(projectDir, 'KNOWLEDGE.md'), md);
  }

  private async generateSummary(
    projectId: string,
    knowledge: ProjectKnowledge,
    onProgress?: (msg: string) => void
  ): Promise<void> {
    onProgress?.('Generating summary with AI...');

    const prompt = `Analyze this codebase knowledge and extract key business rules and test scenarios:

## Functions (${knowledge.functions.length} total)
${knowledge.functions.slice(0, 30).map(f => `- ${f.name}: ${f.scenarios.length} scenarios, complexity ${f.complexity}`).join('\n')}

## API Endpoints
${knowledge.apiEndpoints.map(e => `- ${e.method} ${e.path}`).join('\n')}

## Error Types
${knowledge.errorTypes.join(', ')}

Please provide:
1. Key business rules inferred from the code
2. Critical test scenarios that MUST be tested
3. Common edge cases to watch for

Output as JSON:
{
  "businessRules": ["rule1", "rule2"],
  "criticalScenarios": ["scenario1", "scenario2"],
  "edgeCases": ["case1", "case2"]
}`;

    try {
      const response = await this.llm.chat(prompt);
      let json = response;
      if (response.includes('```json')) {
        json = response.split('```json')[1].split('```')[0];
      }
      const result = JSON.parse(json.trim());

      // Update knowledge
      knowledge.businessRules = result.businessRules || [];
      this.saveKnowledge(projectId, knowledge);

      // Append to markdown
      const projectDir = this.projectManager.getProjectDir(projectId);
      const summaryMd = `
## AI-Generated Insights

### Business Rules
${result.businessRules?.map((r: string) => `- ${r}`).join('\n') || 'None identified'}

### Critical Test Scenarios
${result.criticalScenarios?.map((s: string) => `- ${s}`).join('\n') || 'None identified'}

### Edge Cases to Test
${result.edgeCases?.map((c: string) => `- ${c}`).join('\n') || 'None identified'}
`;
      fs.appendFileSync(path.join(projectDir, 'KNOWLEDGE.md'), summaryMd);
    } catch {
      onProgress?.('Could not generate AI summary');
    }
  }
}
