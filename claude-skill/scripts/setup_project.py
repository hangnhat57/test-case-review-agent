#!/usr/bin/env python3
"""
Setup a new project with repository and learn source code.
All-in-one script for quick project initialization.
"""

import argparse
import subprocess
import sys
import os
import json
import uuid
from pathlib import Path
from datetime import datetime

def get_memory_path():
    return os.environ.get('TC_REVIEW_MEMORY', './memory')

def run_command(cmd, check=True):
    """Run shell command and return output."""
    result = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    if check and result.returncode != 0:
        print(f"Error: {result.stderr}", file=sys.stderr)
        sys.exit(1)
    return result.stdout.strip()

def create_project(name, description=None):
    """Create a new project."""
    memory_path = Path(get_memory_path())
    projects_file = memory_path / 'projects.json'
    
    # Ensure directory exists
    memory_path.mkdir(parents=True, exist_ok=True)
    
    # Load existing projects
    projects = []
    if projects_file.exists():
        projects = json.loads(projects_file.read_text())
    
    # Check if project exists
    for p in projects:
        if p['name'] == name:
            print(f"Project '{name}' already exists (id: {p['id']})")
            return p
    
    # Create new project
    project = {
        'id': str(uuid.uuid4())[:8],
        'name': name,
        'description': description or f"Project {name}",
        'repos': [],
        'tags': [],
        'createdAt': datetime.now().isoformat(),
        'updatedAt': datetime.now().isoformat()
    }
    
    projects.append(project)
    projects_file.write_text(json.dumps(projects, indent=2))
    
    print(f"✅ Created project '{name}' (id: {project['id']})")
    return project

def add_repo(project_name, repo_url, branch='main'):
    """Add a repository to a project."""
    memory_path = Path(get_memory_path())
    projects_file = memory_path / 'projects.json'
    
    if not projects_file.exists():
        print("Error: No projects found. Create a project first.", file=sys.stderr)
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
    
    # Check if repo already added
    for r in project['repos']:
        if r['url'] == repo_url:
            print(f"Repository already added: {repo_url}")
            return project
    
    # Add repo
    project['repos'].append({
        'url': repo_url,
        'branch': branch,
        'addedAt': datetime.now().isoformat()
    })
    project['updatedAt'] = datetime.now().isoformat()
    
    projects_file.write_text(json.dumps(projects, indent=2))
    print(f"✅ Added repo: {repo_url}")
    
    return project

def clone_repo(repo_url, target_dir):
    """Clone a repository."""
    if target_dir.exists():
        print(f"Repository already cloned: {target_dir}")
        # Pull latest
        run_command(f"cd {target_dir} && git pull", check=False)
        return
    
    print(f"Cloning {repo_url}...")
    run_command(f"git clone --depth 1 {repo_url} {target_dir}")
    print(f"✅ Cloned to {target_dir}")

def learn_project(project_name):
    """Learn source code from all repos in a project."""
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
    
    if not project['repos']:
        print("Error: No repositories in project. Add a repo first.", file=sys.stderr)
        sys.exit(1)
    
    project_dir = memory_path / 'projects' / project['id']
    repos_dir = project_dir / 'repos'
    repos_dir.mkdir(parents=True, exist_ok=True)
    
    # Clone all repos
    for repo in project['repos']:
        repo_name = repo['url'].split('/')[-1].replace('.git', '')
        target_dir = repos_dir / repo_name
        clone_repo(repo['url'], target_dir)
    
    print(f"\n📚 Learning source code from {len(project['repos'])} repo(s)...")
    
    # Analyze code (simplified - in real impl would use AST parsing + LLM)
    knowledge = {
        'functions': [],
        'apiEndpoints': [],
        'errorTypes': [],
        'businessRules': [],
        'learnedAt': datetime.now().isoformat()
    }
    
    # Find source files
    extensions = ['.ts', '.js', '.py', '.java', '.go', '.tsx', '.jsx']
    file_count = 0
    
    for ext in extensions:
        for file_path in repos_dir.rglob(f'*{ext}'):
            if 'node_modules' in str(file_path) or '.git' in str(file_path):
                continue
            
            file_count += 1
            rel_path = file_path.relative_to(repos_dir)
            
            # Extract basic info (simplified)
            content = file_path.read_text(errors='ignore')
            
            # Find functions (very basic regex)
            import re
            
            # TypeScript/JavaScript functions
            for match in re.finditer(r'(?:async\s+)?(?:function|const|let|var)\s+(\w+)\s*[=\(]', content):
                knowledge['functions'].append({
                    'name': match.group(1),
                    'filePath': str(rel_path),
                    'complexity': 5,  # Placeholder
                    'scenarios': [
                        {'type': 'happy', 'description': f'{match.group(1)} succeeds'},
                        {'type': 'negative', 'description': f'{match.group(1)} fails with invalid input'},
                        {'type': 'error', 'description': f'{match.group(1)} handles errors'}
                    ]
                })
            
            # Find API endpoints (Express-style)
            for match in re.finditer(r'\.(get|post|put|delete|patch)\s*\(\s*[\'"]([^\'"]+)[\'"]', content, re.IGNORECASE):
                knowledge['apiEndpoints'].append({
                    'method': match.group(1).upper(),
                    'path': match.group(2),
                    'filePath': str(rel_path)
                })
            
            # Find error types
            for match in re.finditer(r'class\s+(\w*Error)\s+extends', content):
                if match.group(1) not in knowledge['errorTypes']:
                    knowledge['errorTypes'].append(match.group(1))
    
    # Save knowledge
    knowledge_file = project_dir / 'knowledge.json'
    knowledge_file.write_text(json.dumps(knowledge, indent=2))
    
    # Generate markdown summary
    md_file = project_dir / 'KNOWLEDGE.md'
    md_content = f"""# Project Knowledge: {project['name']}

Generated: {datetime.now().isoformat()}

## Summary
- Files analyzed: {file_count}
- Functions: {len(knowledge['functions'])}
- API Endpoints: {len(knowledge['apiEndpoints'])}
- Error Types: {len(knowledge['errorTypes'])}

## API Endpoints
| Method | Path | File |
|--------|------|------|
"""
    for ep in knowledge['apiEndpoints'][:20]:
        md_content += f"| {ep['method']} | {ep['path']} | {ep['filePath']} |\n"
    
    md_content += "\n## Error Types\n"
    for err in knowledge['errorTypes'][:10]:
        md_content += f"- {err}\n"
    
    md_content += "\n## Functions (Top 20)\n"
    for func in knowledge['functions'][:20]:
        md_content += f"- `{func['name']}` ({func['filePath']})\n"
    
    md_file.write_text(md_content)
    
    print(f"✅ Learned {file_count} files")
    print(f"   - Functions: {len(knowledge['functions'])}")
    print(f"   - Endpoints: {len(knowledge['apiEndpoints'])}")
    print(f"   - Error types: {len(knowledge['errorTypes'])}")
    print(f"\nKnowledge saved to: {project_dir}")

def main():
    parser = argparse.ArgumentParser(
        description='Setup a new project with repository and learn source code.',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  %(prog)s myproject https://github.com/org/repo.git
  %(prog)s myproject https://github.com/org/repo.git --branch develop
  %(prog)s myproject https://github.com/org/api.git https://github.com/org/web.git
        """
    )
    parser.add_argument('project', help='Project name')
    parser.add_argument('repos', nargs='+', help='Repository URL(s)')
    parser.add_argument('--branch', '-b', default='main', help='Branch to clone (default: main)')
    parser.add_argument('--description', '-d', help='Project description')
    parser.add_argument('--skip-learn', action='store_true', help='Skip learning step')
    
    args = parser.parse_args()
    
    print(f"🚀 Setting up project: {args.project}\n")
    
    # Step 1: Create project
    project = create_project(args.project, args.description)
    
    # Step 2: Add repos
    for repo_url in args.repos:
        add_repo(args.project, repo_url, args.branch)
    
    # Step 3: Learn
    if not args.skip_learn:
        print()
        learn_project(args.project)
    
    print(f"\n✅ Project '{args.project}' is ready!")
    print(f"\nNext steps:")
    print(f"  python scripts/review.py <testcase.md> --project {args.project}")

if __name__ == '__main__':
    main()
