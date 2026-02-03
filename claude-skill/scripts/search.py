#!/usr/bin/env python3
"""
Search project knowledge.
"""

import argparse
import json
import sys
import os
from pathlib import Path

def get_memory_path():
    return os.environ.get('TC_REVIEW_MEMORY', './memory')

def load_knowledge(project_name):
    """Load project knowledge."""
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
    
    return json.loads(knowledge_file.read_text())

def search(knowledge, query, limit=10):
    """Search knowledge base."""
    query_lower = query.lower()
    keywords = query_lower.split()
    results = []
    
    # Search functions
    for func in knowledge.get('functions', []):
        text = f"{func['name']} {func['filePath']}".lower()
        scenarios_text = ' '.join(s['description'] for s in func.get('scenarios', []))
        text += ' ' + scenarios_text.lower()
        
        matches = sum(1 for kw in keywords if kw in text)
        if matches > 0:
            results.append({
                'type': 'function',
                'name': func['name'],
                'file': func['filePath'],
                'scenarios': [s['description'] for s in func.get('scenarios', [])],
                'score': matches / len(keywords)
            })
    
    # Search endpoints
    for ep in knowledge.get('apiEndpoints', []):
        text = f"{ep['method']} {ep['path']} {ep['filePath']}".lower()
        
        matches = sum(1 for kw in keywords if kw in text)
        if matches > 0:
            results.append({
                'type': 'endpoint',
                'name': f"{ep['method']} {ep['path']}",
                'file': ep['filePath'],
                'score': matches / len(keywords)
            })
    
    # Search error types
    for err in knowledge.get('errorTypes', []):
        if any(kw in err.lower() for kw in keywords):
            results.append({
                'type': 'error',
                'name': err,
                'score': 0.5
            })
    
    # Sort by score
    results.sort(key=lambda x: -x['score'])
    
    return results[:limit]

def main():
    parser = argparse.ArgumentParser(
        description='Search project knowledge.',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  %(prog)s myproject "payment validation"
  %(prog)s myproject "login" --limit 5
  %(prog)s myproject "error handling" --format json
        """
    )
    parser.add_argument('project', help='Project name or ID')
    parser.add_argument('query', help='Search query')
    parser.add_argument('--limit', '-n', type=int, default=10, help='Max results')
    parser.add_argument('--format', '-f', choices=['text', 'json'], default='text')
    
    args = parser.parse_args()
    
    knowledge = load_knowledge(args.project)
    results = search(knowledge, args.query, args.limit)
    
    if args.format == 'json':
        print(json.dumps(results, indent=2))
        return
    
    if not results:
        print(f"No results found for: {args.query}")
        return
    
    print(f"\n🔍 Search results for \"{args.query}\"\n")
    
    for r in results:
        icon = {'function': '⚙️', 'endpoint': '🔌', 'error': '❌'}.get(r['type'], '•')
        print(f"{icon} [{r['type']}] {r['name']}")
        
        if 'file' in r:
            print(f"   File: {r['file']}")
        
        if 'scenarios' in r and r['scenarios']:
            print(f"   Scenarios:")
            for s in r['scenarios'][:3]:
                print(f"     - {s}")
        
        print()

if __name__ == '__main__':
    main()
