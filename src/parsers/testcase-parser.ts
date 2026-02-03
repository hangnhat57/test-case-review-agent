// src/parsers/testcase-parser.ts
// Parse Test Case Documents (Markdown format)

import * as fs from 'fs';
import * as path from 'path';
import { TestCaseDocument, TestStep, TestSuiteDocument } from '../types/index.js';

export class TestCaseParser {
  
  parseFile(filePath: string): TestSuiteDocument {
    const content = fs.readFileSync(filePath, 'utf-8');
    return this.parseContent(content, filePath);
  }

  parseContent(content: string, filePath: string = 'unknown'): TestSuiteDocument {
    const testCases: TestCaseDocument[] = [];
    
    // Split by test case headers (# TC-xxx or ## TC-xxx)
    const tcPattern = /(?:^|\n)(#{1,2})\s*(TC[-_]?\d+[^\n]*)/gi;
    const matches = [...content.matchAll(tcPattern)];
    
    if (matches.length === 0) {
      // Try alternative patterns
      const altPattern = /(?:^|\n)(#{1,2})\s*(Test\s*Case[:\s]*[^\n]+)/gi;
      matches.push(...content.matchAll(altPattern));
    }

    for (let i = 0; i < matches.length; i++) {
      const match = matches[i];
      const startIndex = match.index! + match[0].indexOf(match[2]);
      const endIndex = matches[i + 1]?.index ?? content.length;
      const tcContent = content.slice(startIndex, endIndex);
      
      const testCase = this.parseTestCase(tcContent, filePath);
      if (testCase) {
        testCases.push(testCase);
      }
    }

    // If no structured test cases found, treat whole file as one
    if (testCases.length === 0) {
      const tc = this.parseTestCase(content, filePath);
      if (tc) testCases.push(tc);
    }

    return {
      name: path.basename(filePath, path.extname(filePath)),
      filePath,
      testCases,
    };
  }

  private parseTestCase(content: string, filePath: string): TestCaseDocument | null {
    const lines = content.split('\n');
    
    // Extract ID and Title from first line
    const titleLine = lines[0];
    const idMatch = titleLine.match(/TC[-_]?(\d+)/i);
    const id = idMatch ? `TC-${idMatch[1]}` : `TC-${Date.now()}`;
    const title = titleLine.replace(/^#+\s*/, '').replace(/TC[-_]?\d+[:\s]*/i, '').trim();

    if (!title) return null;

    // Parse sections
    const sections = this.extractSections(content);
    
    // Extract preconditions
    const preconditions = this.extractListItems(
      sections['preconditions'] || 
      sections['precondition'] || 
      sections['prerequisites'] ||
      sections['setup'] ||
      ''
    );

    // Extract steps
    const steps = this.extractSteps(
      sections['steps'] || 
      sections['test steps'] || 
      sections['procedure'] ||
      ''
    );

    // Extract expected results
    const expectedResults = this.extractListItems(
      sections['expected result'] || 
      sections['expected results'] ||
      sections['expected'] ||
      sections['result'] ||
      ''
    );

    // Detect type
    const type = this.detectTestType(title, content);
    
    // Detect priority
    const priority = this.detectPriority(content);

    // Extract tags
    const tags = this.extractTags(content);

    return {
      id,
      title,
      preconditions,
      steps,
      expectedResults,
      tags,
      priority,
      type,
      filePath,
      rawContent: content,
    };
  }

  private extractSections(content: string): Record<string, string> {
    const sections: Record<string, string> = {};
    
    // Match ## Section or **Section** or Section:
    const sectionPattern = /(?:^|\n)(?:#{2,3}\s*|(?:\*\*))?(preconditions?|prerequisites?|setup|steps?|test\s*steps?|procedure|expected\s*results?|expected|results?|tags?|priority|description|notes?)(?:\*\*)?[:\s]*\n?([\s\S]*?)(?=(?:\n#{2,3}\s|\n\*\*|$))/gi;
    
    let match;
    while ((match = sectionPattern.exec(content)) !== null) {
      const sectionName = match[1].toLowerCase().trim();
      const sectionContent = match[2].trim();
      sections[sectionName] = sectionContent;
    }

    return sections;
  }

  private extractListItems(content: string): string[] {
    if (!content) return [];
    
    const items: string[] = [];
    const lines = content.split('\n');
    
    for (const line of lines) {
      // Match: - item, * item, 1. item, • item
      const match = line.match(/^\s*(?:[-*•]|\d+\.)\s*(.+)/);
      if (match) {
        items.push(match[1].trim());
      } else if (line.trim() && !line.match(/^#/)) {
        // Plain text line
        items.push(line.trim());
      }
    }
    
    return items.filter(Boolean);
  }

  private extractSteps(content: string): TestStep[] {
    if (!content) return [];
    
    const steps: TestStep[] = [];
    const lines = content.split('\n');
    let currentStep: Partial<TestStep> | null = null;

    for (const line of lines) {
      // Match numbered steps: 1. Action, Step 1: Action
      const stepMatch = line.match(/^\s*(?:step\s*)?(\d+)[\.\):\s]+(.+)/i);
      
      if (stepMatch) {
        if (currentStep) {
          steps.push(currentStep as TestStep);
        }
        currentStep = {
          number: parseInt(stepMatch[1]),
          action: stepMatch[2].trim(),
        };
      } else if (currentStep) {
        // Check for expected result inline
        const expectedMatch = line.match(/^\s*(?:expected|result|→|=>)[:\s]*(.+)/i);
        if (expectedMatch) {
          currentStep.expectedResult = expectedMatch[1].trim();
        }
        // Check for data
        const dataMatch = line.match(/^\s*(?:data|input|value)[:\s]*(.+)/i);
        if (dataMatch) {
          currentStep.data = dataMatch[1].trim();
        }
      }
    }
    
    if (currentStep) {
      steps.push(currentStep as TestStep);
    }

    // If no numbered steps, try bullet points
    if (steps.length === 0) {
      const items = this.extractListItems(content);
      items.forEach((item, idx) => {
        steps.push({
          number: idx + 1,
          action: item,
        });
      });
    }

    return steps;
  }

  private detectTestType(title: string, content: string): TestCaseDocument['type'] {
    const lower = (title + content).toLowerCase();
    
    if (lower.includes('negative') || lower.includes('invalid') || lower.includes('error') || lower.includes('fail')) {
      return 'negative';
    }
    if (lower.includes('boundary') || lower.includes('limit') || lower.includes('max') || lower.includes('min')) {
      return 'boundary';
    }
    if (lower.includes('edge') || lower.includes('corner') || lower.includes('special')) {
      return 'edge';
    }
    return 'positive';
  }

  private detectPriority(content: string): TestCaseDocument['priority'] {
    const lower = content.toLowerCase();
    
    if (lower.includes('priority: critical') || lower.includes('p0') || lower.includes('blocker')) {
      return 'critical';
    }
    if (lower.includes('priority: high') || lower.includes('p1')) {
      return 'high';
    }
    if (lower.includes('priority: low') || lower.includes('p3')) {
      return 'low';
    }
    return 'medium';
  }

  private extractTags(content: string): string[] {
    const tags: string[] = [];
    
    // Match: Tags: tag1, tag2 or #tag1 #tag2
    const tagLineMatch = content.match(/tags?[:\s]+([^\n]+)/i);
    if (tagLineMatch) {
      tags.push(...tagLineMatch[1].split(/[,\s]+/).map(t => t.replace(/^#/, '').trim()).filter(Boolean));
    }
    
    // Match hashtags
    const hashtagMatch = content.match(/#(\w+)/g);
    if (hashtagMatch) {
      tags.push(...hashtagMatch.map(t => t.replace(/^#/, '')));
    }

    return [...new Set(tags)];
  }
}
