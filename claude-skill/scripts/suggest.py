#!/usr/bin/env python3
"""
Suggest new test cases based on project knowledge.
"""

import argparse
import json
import sys
import os
from pathlib import Path

def get_memory_path():
    return os.environ.get('TC_REVIEW_MEMORY', './memory')

def load_project_data(project_name):
    """Load project and knowledge."""
    memory_path = Path(get_memory_path())
    projects_file = memory_path / 'projects.json'
    
    if not projects_file.exists():
        print("Error: No projects found.", file=sys.stderr)
        sys.exit(1)
    
    projects = json.loads(projects_file.read_text())
    
    project = None
    for p in projects:
        if p['name'] == project_name or p['id'] == project_name:
            project = p
            break
    
    if not project:
        print(f"Error: Project '{project_name}' not found.", file=sys.stderr)
        sys.exit(1)
    
    knowledge_file = memory_path / 'projects' / project['id'] / 'knowledge.json'
    if not knowledge_file.exists():
        print("Error: No knowledge found. Run learn.py first.", file=sys.stderr)
        sys.exit(1)
    
    knowledge = json.loads(knowledge_file.read_text())
    
    # Load gaps if available
    gaps_file = memory_path / 'gaps' / f"{project['id']}.md"
    gaps = []
    if gaps_file.exists():
        content = gaps_file.read_text()
        for line in content.split('\n'):
            if line.startswith('- '):
                gaps.append(line[2:].split(' (from:')[0])
    
    return project, knowledge, gaps

def generate_suggestions(knowledge, gaps, limit=10):
    """Generate test case suggestions."""
    suggestions = []
    tc_num = 1
    
    # Priority 1: Previous gaps
    for gap in gaps[:3]:
        suggestions.append({
            'id': f'TC-SUG-{tc_num:03d}',
            'title': gap,
            'priority': 'HIGH',
            'reason': 'Previously identified gap',
            'preconditions': ['System configured', 'Test data ready'],
            'steps': [
                'Setup preconditions',
                f'Execute: {gap}',
                'Verify expected behavior'
            ],
            'expectedResult': f'{gap} works correctly'
        })
        tc_num += 1
    
    # Priority 2: Error handling for each error type
    for err_type in knowledge.get('errorTypes', [])[:3]:
        suggestions.append({
            'id': f'TC-SUG-{tc_num:03d}',
            'title': f'Handle {err_type}',
            'priority': 'HIGH',
            'reason': f'Error type found in codebase: {err_type}',
            'preconditions': ['System in state that can trigger error'],
            'steps': [
                f'Trigger condition for {err_type}',
                'Observe system response',
                'Verify error handling'
            ],
            'expectedResult': f'{err_type} is handled gracefully with proper message'
        })
        tc_num += 1
    
    # Priority 3: Endpoint tests
    for ep in knowledge.get('apiEndpoints', [])[:3]:
        # Happy path
        suggestions.append({
            'id': f'TC-SUG-{tc_num:03d}',
            'title': f'{ep["method"]} {ep["path"]} - Success',
            'priority': 'MEDIUM',
            'reason': 'API endpoint coverage',
            'preconditions': ['API server running', 'Valid authentication'],
            'steps': [
                f'Send valid {ep["method"]} request to {ep["path"]}',
                'Include all required parameters',
                'Check response'
            ],
            'expectedResult': 'Returns 200 OK with expected data'
        })
        tc_num += 1
        
        # Error case
        suggestions.append({
            'id': f'TC-SUG-{tc_num:03d}',
            'title': f'{ep["method"]} {ep["path"]} - Invalid Input',
            'priority': 'MEDIUM',
            'reason': 'API endpoint error handling',
            'preconditions': ['API server running'],
            'steps': [
                f'Send {ep["method"]} request with invalid data',
                'Check error response'
            ],
            'expectedResult': 'Returns 400 Bad Request with error details'
        })
        tc_num += 1
    
    # Priority 4: Complex function scenarios
    complex_funcs = sorted(
        knowledge.get('functions', []),
        key=lambda f: f.get('complexity', 0),
        reverse=True
    )[:3]
    
    for func in complex_funcs:
        for scenario in func.get('scenarios', [])[:2]:
            suggestions.append({
                'id': f'TC-SUG-{tc_num:03d}',
                'title': f'{func["name"]} - {scenario["type"].title()}',
                'priority': 'LOW' if scenario['type'] == 'happy' else 'MEDIUM',
                'reason': f'Scenario from {func["filePath"]}',
                'preconditions': ['Function dependencies ready'],
                'steps': [
                    f'Setup for {scenario["type"]} path',
                    f'Call {func["name"]}',
                    'Verify result'
                ],
                'expectedResult': scenario['description']
            })
            tc_num += 1
    
    return suggestions[:limit]

def print_suggestions(suggestions, format='text'):
    """Print suggestions."""
    if format == 'json':
        print(json.dumps(suggestions, indent=2))
        return
    
    if format == 'markdown':
        print("# Suggested Test Cases\n")
        for tc in suggestions:
            print(f"## {tc['id']}: {tc['title']}\n")
            print(f"**Priority:** {tc['priority']}")
            print(f"**Reason:** {tc['reason']}\n")
            print("**Preconditions:**")
            for pre in tc['preconditions']:
                print(f"- {pre}")
            print("\n**Steps:**")
            for i, step in enumerate(tc['steps'], 1):
                print(f"{i}. {step}")
            print(f"\n**Expected Result:**\n{tc['expectedResult']}\n")
            print("---\n")
        return
    
    # Text format
    print(f"\n💡 Suggested Test Cases ({len(suggestions)})\n")
    print("="*60)
    
    for tc in suggestions:
        priority_icon = {'HIGH': '🔴', 'MEDIUM': '🟡', 'LOW': '🟢'}.get(tc['priority'], '⚪')
        print(f"\n{priority_icon} {tc['id']}: {tc['title']}")
        print(f"   Priority: {tc['priority']}")
        print(f"   Reason: {tc['reason']}")
        print(f"   Steps: {' → '.join(tc['steps'][:3])}")

def main():
    parser = argparse.ArgumentParser(
        description='Suggest new test cases based on project knowledge.',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  %(prog)s myproject
  %(prog)s myproject --limit 5
  %(prog)s myproject --format markdown > suggested-tests.md
        """
    )
    parser.add_argument('project', help='Project name or ID')
    parser.add_argument('--limit', '-n', type=int, default=10, help='Max suggestions')
    parser.add_argument('--format', '-f', choices=['text', 'json', 'markdown'], default='text')
    parser.add_argument('--output', '-o', help='Output file')
    
    args = parser.parse_args()
    
    project, knowledge, gaps = load_project_data(args.project)
    suggestions = generate_suggestions(knowledge, gaps, args.limit)
    
    if args.output:
        with open(args.output, 'w') as f:
            if args.format == 'json':
                f.write(json.dumps(suggestions, indent=2))
            elif args.format == 'markdown':
                # Redirect stdout temporarily
                import io
                old_stdout = sys.stdout
                sys.stdout = io.StringIO()
                print_suggestions(suggestions, 'markdown')
                f.write(sys.stdout.getvalue())
                sys.stdout = old_stdout
            else:
                f.write(json.dumps(suggestions, indent=2))
        print(f"Suggestions saved to: {args.output}")
    else:
        print_suggestions(suggestions, args.format)

if __name__ == '__main__':
    main()
