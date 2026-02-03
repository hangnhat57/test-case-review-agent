// src/parsers/code-parser.ts
// Parse source code to extract scenarios/branches for coverage analysis

import * as fs from 'fs';
import * as path from 'path';
import { CodePath, CodeScenario, Branch, ErrorHandler, Validation } from '../types/index.js';

export class CodeParser {
  
  parseFile(filePath: string): CodePath[] {
    const content = fs.readFileSync(filePath, 'utf-8');
    const ext = path.extname(filePath);

    if (ext === '.py') {
      return this.parsePython(filePath, content);
    } else if (['.ts', '.tsx', '.js', '.jsx'].includes(ext)) {
      return this.parseTypeScript(filePath, content);
    } else if (['.java'].includes(ext)) {
      return this.parseJava(filePath, content);
    }

    throw new Error(`Unsupported file type: ${ext}`);
  }

  private parsePython(filePath: string, content: string): CodePath[] {
    const codePaths: CodePath[] = [];
    
    // Find all functions/methods
    const funcRegex = /^([ \t]*)(async\s+)?def\s+(\w+)\s*\(([^)]*)\)(?:\s*->\s*([^:]+))?:/gm;
    let match;

    while ((match = funcRegex.exec(content)) !== null) {
      const indent = match[1].length;
      const funcName = match[3];
      const lineNumber = content.slice(0, match.index).split('\n').length;
      
      // Extract function body
      const body = this.extractPythonBody(content, match.index, indent);
      
      // Extract scenarios from the function
      const scenarios = this.extractPythonScenarios(body, funcName, filePath, lineNumber);
      const branches = this.extractPythonBranches(body, lineNumber);
      const errorHandling = this.extractPythonErrors(body, lineNumber);
      const validations = this.extractPythonValidations(body, lineNumber);

      codePaths.push({
        function: funcName,
        filePath,
        scenarios,
        branches,
        errorHandling,
        validations,
        complexity: this.calculateComplexity(body),
      });
    }

    return codePaths;
  }

  private parseTypeScript(filePath: string, content: string): CodePath[] {
    const codePaths: CodePath[] = [];
    
    // Functions & methods
    const funcRegex = /(?:async\s+)?(?:function\s+)?(\w+)\s*(?:<[^>]+>)?\s*\(([^)]*)\)(?:\s*:\s*[^{]+)?\s*{/g;
    let match;

    while ((match = funcRegex.exec(content)) !== null) {
      const funcName = match[1];
      if (['if', 'for', 'while', 'switch', 'catch'].includes(funcName)) continue;
      
      const lineNumber = content.slice(0, match.index).split('\n').length;
      const body = this.extractTsBody(content, match.index + match[0].length - 1);
      
      const scenarios = this.extractTsScenarios(body, funcName, filePath, lineNumber);
      const branches = this.extractTsBranches(body, lineNumber);
      const errorHandling = this.extractTsErrors(body, lineNumber);
      const validations = this.extractTsValidations(body, lineNumber);

      codePaths.push({
        function: funcName,
        filePath,
        scenarios,
        branches,
        errorHandling,
        validations,
        complexity: this.calculateComplexity(body),
      });
    }

    return codePaths;
  }

  private parseJava(filePath: string, content: string): CodePath[] {
    const codePaths: CodePath[] = [];
    
    const methodRegex = /(?:public|private|protected)?\s*(?:static\s+)?(?:\w+(?:<[^>]+>)?)\s+(\w+)\s*\(([^)]*)\)\s*(?:throws\s+[^{]+)?\s*{/g;
    let match;

    while ((match = methodRegex.exec(content)) !== null) {
      const funcName = match[1];
      const lineNumber = content.slice(0, match.index).split('\n').length;
      const body = this.extractTsBody(content, match.index + match[0].length - 1);
      
      codePaths.push({
        function: funcName,
        filePath,
        scenarios: this.extractJavaScenarios(body, funcName, filePath, lineNumber),
        branches: this.extractTsBranches(body, lineNumber),
        errorHandling: this.extractJavaErrors(body, lineNumber),
        validations: this.extractTsValidations(body, lineNumber),
        complexity: this.calculateComplexity(body),
      });
    }

    return codePaths;
  }

  // ==================== SCENARIO EXTRACTION ====================

  private extractPythonScenarios(body: string, funcName: string, filePath: string, baseLine: number): CodeScenario[] {
    const scenarios: CodeScenario[] = [];
    let scenarioId = 1;

    // Happy path (function executes successfully)
    scenarios.push({
      id: `${funcName}-S${scenarioId++}`,
      description: `${funcName} executes successfully`,
      type: 'happy_path',
      condition: 'All validations pass',
      codeReference: `${filePath}:${baseLine}`,
      expectedOutcome: 'Function completes without error',
    });

    // Extract from if conditions
    const ifRegex = /if\s+(.+?):/g;
    let match;
    while ((match = ifRegex.exec(body)) !== null) {
      const condition = match[1].trim();
      const line = baseLine + body.slice(0, match.index).split('\n').length - 1;
      
      // Determine scenario type
      const type = this.classifyCondition(condition);
      
      scenarios.push({
        id: `${funcName}-S${scenarioId++}`,
        description: `When ${this.humanizeCondition(condition)}`,
        type,
        condition,
        codeReference: `${filePath}:${line}`,
        expectedOutcome: this.inferOutcome(body, match.index),
      });

      // Add negative scenario (condition is false)
      scenarios.push({
        id: `${funcName}-S${scenarioId++}`,
        description: `When NOT ${this.humanizeCondition(condition)}`,
        type: type === 'validation' ? 'error' : 'edge_case',
        condition: `not (${condition})`,
        codeReference: `${filePath}:${line}`,
        expectedOutcome: 'Alternative path executed',
      });
    }

    // Extract from raise/exception
    const raiseRegex = /raise\s+(\w+)\s*\(([^)]*)\)?/g;
    while ((match = raiseRegex.exec(body)) !== null) {
      const errorType = match[1];
      const line = baseLine + body.slice(0, match.index).split('\n').length - 1;
      
      scenarios.push({
        id: `${funcName}-S${scenarioId++}`,
        description: `Error: ${errorType}`,
        type: 'error',
        condition: this.findConditionBefore(body, match.index),
        codeReference: `${filePath}:${line}`,
        expectedOutcome: `Raises ${errorType}`,
      });
    }

    return scenarios;
  }

  private extractTsScenarios(body: string, funcName: string, filePath: string, baseLine: number): CodeScenario[] {
    const scenarios: CodeScenario[] = [];
    let scenarioId = 1;

    scenarios.push({
      id: `${funcName}-S${scenarioId++}`,
      description: `${funcName} executes successfully`,
      type: 'happy_path',
      condition: 'All validations pass',
      codeReference: `${filePath}:${baseLine}`,
      expectedOutcome: 'Function completes without error',
    });

    // if conditions
    const ifRegex = /if\s*\((.+?)\)\s*{/g;
    let match;
    while ((match = ifRegex.exec(body)) !== null) {
      const condition = match[1].trim();
      const line = baseLine + body.slice(0, match.index).split('\n').length - 1;
      const type = this.classifyCondition(condition);
      
      scenarios.push({
        id: `${funcName}-S${scenarioId++}`,
        description: `When ${this.humanizeCondition(condition)}`,
        type,
        condition,
        codeReference: `${filePath}:${line}`,
        expectedOutcome: this.inferOutcome(body, match.index),
      });
    }

    // throw statements
    const throwRegex = /throw\s+new\s+(\w+)\s*\(([^)]*)\)/g;
    while ((match = throwRegex.exec(body)) !== null) {
      const errorType = match[1];
      const line = baseLine + body.slice(0, match.index).split('\n').length - 1;
      
      scenarios.push({
        id: `${funcName}-S${scenarioId++}`,
        description: `Error: ${errorType}`,
        type: 'error',
        condition: this.findConditionBefore(body, match.index),
        codeReference: `${filePath}:${line}`,
        expectedOutcome: `Throws ${errorType}`,
      });
    }

    return scenarios;
  }

  private extractJavaScenarios(body: string, funcName: string, filePath: string, baseLine: number): CodeScenario[] {
    // Similar to TS
    return this.extractTsScenarios(body, funcName, filePath, baseLine);
  }

  // ==================== BRANCH EXTRACTION ====================

  private extractPythonBranches(body: string, baseLine: number): Branch[] {
    const branches: Branch[] = [];
    
    const patterns = [
      { regex: /if\s+(.+?):/g, type: 'if' as const },
      { regex: /elif\s+(.+?):/g, type: 'elif' as const },
      { regex: /else:/g, type: 'else' as const },
    ];

    for (const { regex, type } of patterns) {
      let match;
      while ((match = regex.exec(body)) !== null) {
        const line = baseLine + body.slice(0, match.index).split('\n').length - 1;
        const indent = body.slice(body.lastIndexOf('\n', match.index) + 1, match.index).length;
        
        branches.push({
          condition: match[1]?.trim() || type,
          lineNumber: line,
          type,
          nestedLevel: Math.floor(indent / 4),
        });
      }
    }

    return branches;
  }

  private extractTsBranches(body: string, baseLine: number): Branch[] {
    const branches: Branch[] = [];
    
    const patterns = [
      { regex: /if\s*\((.+?)\)\s*{/g, type: 'if' as const },
      { regex: /else\s+if\s*\((.+?)\)\s*{/g, type: 'elif' as const },
      { regex: /else\s*{/g, type: 'else' as const },
      { regex: /\?\s*([^:]+)\s*:/g, type: 'ternary' as const },
    ];

    for (const { regex, type } of patterns) {
      let match;
      while ((match = regex.exec(body)) !== null) {
        const line = baseLine + body.slice(0, match.index).split('\n').length - 1;
        
        branches.push({
          condition: match[1]?.trim() || type,
          lineNumber: line,
          type,
          nestedLevel: 0,
        });
      }
    }

    return branches;
  }

  // ==================== ERROR HANDLING ====================

  private extractPythonErrors(body: string, baseLine: number): ErrorHandler[] {
    const handlers: ErrorHandler[] = [];
    
    const raiseRegex = /raise\s+(\w+)\s*\(([^)]*)\)?/g;
    let match;
    while ((match = raiseRegex.exec(body)) !== null) {
      handlers.push({
        errorType: match[1],
        lineNumber: baseLine + body.slice(0, match.index).split('\n').length - 1,
        message: match[2]?.replace(/['"]/g, '').trim(),
      });
    }

    return handlers;
  }

  private extractTsErrors(body: string, baseLine: number): ErrorHandler[] {
    const handlers: ErrorHandler[] = [];
    
    const throwRegex = /throw\s+new\s+(\w+)\s*\(([^)]*)\)/g;
    let match;
    while ((match = throwRegex.exec(body)) !== null) {
      handlers.push({
        errorType: match[1],
        lineNumber: baseLine + body.slice(0, match.index).split('\n').length - 1,
        message: match[2]?.replace(/['"]/g, '').trim(),
      });
    }

    return handlers;
  }

  private extractJavaErrors(body: string, baseLine: number): ErrorHandler[] {
    return this.extractTsErrors(body, baseLine);
  }

  // ==================== VALIDATIONS ====================

  private extractPythonValidations(body: string, baseLine: number): Validation[] {
    const validations: Validation[] = [];
    
    // Common validation patterns
    const patterns = [
      /if\s+not\s+(\w+)/g,
      /if\s+(\w+)\s+is\s+None/g,
      /if\s+len\((\w+)\)\s*[<>=]/g,
      /if\s+(\w+)\s*[<>=!]+/g,
    ];

    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(body)) !== null) {
        validations.push({
          field: match[1],
          rule: match[0].replace(/^if\s+/, ''),
          lineNumber: baseLine + body.slice(0, match.index).split('\n').length - 1,
        });
      }
    }

    return validations;
  }

  private extractTsValidations(body: string, baseLine: number): Validation[] {
    const validations: Validation[] = [];
    
    const patterns = [
      /if\s*\(\s*!(\w+)/g,
      /if\s*\(\s*(\w+)\s*===?\s*null/g,
      /if\s*\(\s*(\w+)\.length\s*[<>=]/g,
    ];

    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(body)) !== null) {
        validations.push({
          field: match[1],
          rule: match[0].replace(/^if\s*\(\s*/, ''),
          lineNumber: baseLine + body.slice(0, match.index).split('\n').length - 1,
        });
      }
    }

    return validations;
  }

  // ==================== HELPERS ====================

  private extractPythonBody(content: string, startIndex: number, defIndent: number): string {
    const lines = content.slice(startIndex).split('\n');
    const result: string[] = [lines[0]];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const lineIndent = line.match(/^(\s*)/)?.[1].length ?? 0;

      if (line.trim() === '') {
        result.push(line);
        continue;
      }

      if (lineIndent > defIndent) {
        result.push(line);
      } else {
        break;
      }
    }

    return result.join('\n');
  }

  private extractTsBody(content: string, startIndex: number): string {
    let braceCount = 0;
    let started = false;
    let endIndex = startIndex;

    for (let i = startIndex; i < content.length; i++) {
      if (content[i] === '{') {
        braceCount++;
        started = true;
      } else if (content[i] === '}') {
        braceCount--;
        if (started && braceCount === 0) {
          endIndex = i + 1;
          break;
        }
      }
    }

    return content.slice(startIndex, endIndex);
  }

  private calculateComplexity(body: string): number {
    let complexity = 1;
    const patterns = [/\bif\b/g, /\belif\b/g, /\bfor\b/g, /\bwhile\b/g, /\bcatch\b/g, /\bexcept\b/g, /\bcase\b/g, /&&|\|\|/g];
    
    for (const pattern of patterns) {
      const matches = body.match(pattern);
      if (matches) complexity += matches.length;
    }

    return complexity;
  }

  private classifyCondition(condition: string): CodeScenario['type'] {
    const lower = condition.toLowerCase();
    
    if (lower.includes('not ') || lower.includes('!') || lower.includes('is none') || lower.includes('null')) {
      return 'validation';
    }
    if (lower.includes('len(') || lower.includes('.length') || lower.includes('>=') || lower.includes('<=')) {
      return 'boundary';
    }
    return 'edge_case';
  }

  private humanizeCondition(condition: string): string {
    return condition
      .replace(/not\s+/gi, 'NOT ')
      .replace(/is\s+None/gi, 'is null')
      .replace(/\.is_active/g, ' is active')
      .replace(/\.is_locked/g, ' is locked')
      .replace(/_/g, ' ');
  }

  private inferOutcome(body: string, conditionIndex: number): string {
    const after = body.slice(conditionIndex, conditionIndex + 200);
    
    if (after.includes('raise') || after.includes('throw')) return 'Error is raised';
    if (after.includes('return')) return 'Returns early';
    if (after.includes('redirect')) return 'Redirects user';
    
    return 'Conditional logic executed';
  }

  private findConditionBefore(body: string, index: number): string {
    const before = body.slice(Math.max(0, index - 300), index);
    const ifMatch = before.match(/if\s+([^:]+):/);
    return ifMatch ? ifMatch[1].trim() : 'condition met';
  }
}
