#!/usr/bin/env python3
"""
Review a test case document against project knowledge.
Outputs coverage analysis, gaps, and suggestions.
"""

import argparse
import json
import re
import sys
import os
from pathlib import Path
from datetime import datetime

def get_memory_path():
    return os.environ.get('TC_REVIEW_MEMORY', './memory')

def load_project(project_name):
    """Load project by name or ID."""
    memory_path = Path(get_memory_path())
    projects_file = memory_path / 'projects.json'
    
    if not projects_file.exists():
        print("Error: No projects found. Run setup_project.py first.", file=sys.stderr)
        sys.exit(1)
    
    projects = json.loads(projects_file.read_text())
    
    for p in projects:
        if p['name'] == project_name or p['id'] == project_name:
            return p
    
    print(f"Error: Project '{project_name}' not found.", file=sys.stderr)
    print("Available projects:", file=sys.stderr)
    for p in projects:
        print(f"  - {p['name']} (id: {p['id']})", file=sys.stderr)
    sys.exit(1)

def load_knowledge(project_id):
    """Load project knowledge."""
    memory_path = Path(get_memory_path())
    knowledge_file = memory_path / 'projects' / project_id / 'knowledge.json'
    
    if not knowledge_file.exists():
        print(f"Error: No knowledge found for project. Run learn.py first.", file=sys.stderr)
        sys.exit(1)
    
    return json.loads(knowledge_file.read_text())

def parse_test_cases(file_path):
    """Parse Markdown test case file."""
    content = Path(file_path).read_text()
    
    test_suite = {
        'title': '',
        'testCases': []
    }
    
    # Extract suite title
    title_match = re.search(r'^#\s+(?:Test Suite:?\s*)?(.+)$', content, re.MULTILINE)
    if title_match:
        test_suite['title'] = title_match.group(1).strip()
    
    # Split by test cases (## TC-XXX or ## Test Case)
    tc_pattern = r'^##\s+(TC-\d+[:\s].+|.+)$'
    sections = re.split(tc_pattern, content, flags=re.MULTILINE)
    
    current_tc = None
    for i, section in enumerate(sections):
        if i == 0:
            continue
        
        if re.match(r'^TC-\d+|^[A-Z]', section.strip()):
            # This is a title
            current_tc = {
                'id': f'TC-{len(test_suite["testCases"]) + 1:03d}',
                'title': section.strip(),
                'preconditions': [],
                'steps': [],
                'expectedResult': '',
                'tags': []
            }
            
            # Extract ID from title
            id_match = re.match(r'(TC-\d+)', section)
            if id_match:
                current_tc['id'] = id_match.group(1)
                current_tc['title'] = section.replace(id_match.group(1), '').strip(' :-')
        
        elif current_tc:
            # Parse content
            
            # Preconditions
            pre_match = re.search(r'\*\*Preconditions?:?\*\*\s*([\s\S]*?)(?=\*\*|$)', section)
            if pre_match:
                lines = pre_match.group(1).strip().split('\n')
                current_tc['preconditions'] = [
                    re.sub(r'^[-*]\s*', '', line.strip())
                    for line in lines if line.strip() and line.strip() not in ['-', '*']
                ]
            
            # Steps
            steps_match = re.search(r'\*\*Steps?:?\*\*\s*([\s\S]*?)(?=\*\*|$)', section)
            if steps_match:
                lines = steps_match.group(1).strip().split('\n')
                current_tc['steps'] = [
                    re.sub(r'^\d+\.\s*', '', line.strip())
                    for line in lines if line.strip() and re.match(r'^\d+\.', line.strip())
                ]
            
            # Expected Result
            expected_match = re.search(r'\*\*Expected\s*Result:?\*\*\s*([\s\S]*?)(?=\*\*|##|$)', section)
            if expected_match:
                current_tc['expectedResult'] = expected_match.group(1).strip()
            
            # Tags
            tags_match = re.search(r'\*\*Tags?:?\*\*\s*(.+)', section)
            if tags_match:
                current_tc['tags'] = [t.strip() for t in tags_match.group(1).split(',')]
            
            if current_tc['steps'] or current_tc['expectedResult']:
                test_suite['testCases'].append(current_tc)
            current_tc = None
    
    return test_suite

def calculate_coverage(test_cases, knowledge):
    """Calculate coverage of test cases against knowledge."""
    # Get all known scenarios
    all_scenarios = []
    for func in knowledge.get('functions', []):
        for scenario in func.get('scenarios', []):
            all_scenarios.append({
                'function': func['name'],
                'type': scenario['type'],
                'description': scenario['description'],
                'covered': False
            })
    
    # Add endpoint scenarios
    for ep in knowledge.get('apiEndpoints', []):
        all_scenarios.append({
            'endpoint': f"{ep['method']} {ep['path']}",
            'type': 'happy',
            'description': f"{ep['method']} {ep['path']} succeeds",
            'covered': False
        })
        all_scenarios.append({
            'endpoint': f"{ep['method']} {ep['path']}",
            'type': 'negative',
            'description': f"{ep['method']} {ep['path']} handles invalid input",
            'covered': False
        })
    
    # Check coverage
    covered = 0
    for tc in test_cases:
        tc_text = f"{tc['title']} {' '.join(tc['steps'])} {tc['expectedResult']}".lower()
        
        for scenario in all_scenarios:
            if scenario['covered']:
                continue
            
            # Check if test case covers this scenario
            scenario_keywords = scenario['description'].lower().split()
            matches = sum(1 for kw in scenario_keywords if kw in tc_text)
            
            if matches >= 2:  # At least 2 keywords match
                scenario['covered'] = True
                covered += 1
    
    total = len(all_scenarios) if all_scenarios else 1
    
    return {
        'totalScenarios': total,
        'coveredScenarios': covered,
        'missingScenarios': total - covered,
        'coveragePercent': (covered / total) * 100 if total > 0 else 0,
        'scenarios': all_scenarios
    }

def find_gaps(coverage):
    """Find uncovered scenarios."""
    return [
        s['description']
        for s in coverage['scenarios']
        if not s['covered']
    ]

def suggest_test_cases(gaps, knowledge):
    """Generate test case suggestions for gaps."""
    suggestions = []
    
    for i, gap in enumerate(gaps[:5]):  # Top 5 gaps
        suggestions.append({
            'id': f'TC-NEW-{i+1:03d}',
            'title': gap,
            'preconditions': ['System is ready', 'User is authenticated'],
            'steps': [
                'Setup test data',
                f'Execute scenario: {gap}',
                'Verify result'
            ],
            'expectedResult': f'Scenario "{gap}" behaves as expected'
        })
    
    return suggestions

def review_test_suite(test_suite, knowledge):
    """Review test suite against knowledge."""
    coverage = calculate_coverage(test_suite['testCases'], knowledge)
    gaps = find_gaps(coverage)
    suggestions = suggest_test_cases(gaps, knowledge)
    
    # Calculate score
    score = int(coverage['coveragePercent'])
    
    # Penalties
    if len(test_suite['testCases']) < 5:
        score -= 10  # Too few test cases
    
    negative_tests = sum(1 for tc in test_suite['testCases'] 
                         if any(kw in tc['title'].lower() for kw in ['invalid', 'error', 'fail', 'wrong']))
    if negative_tests < len(test_suite['testCases']) * 0.3:
        score -= 10  # Not enough negative tests
    
    score = max(0, min(100, score))  # Clamp 0-100
    
    return {
        'testSuiteFile': test_suite.get('file', 'unknown'),
        'testSuiteTitle': test_suite['title'],
        'reviewDate': datetime.now().isoformat(),
        'overallScore': score,
        'coverageReport': coverage,
        'testCaseCount': len(test_suite['testCases']),
        'gapsFound': gaps,
        'suggestedTestCases': suggestions,
        'recommendations': generate_recommendations(test_suite, coverage, gaps)
    }

def generate_recommendations(test_suite, coverage, gaps):
    """Generate recommendations for improvement."""
    recs = []
    
    if coverage['coveragePercent'] < 70:
        recs.append('Add more test cases to improve coverage')
    
    if len(gaps) > 5:
        recs.append(f'Address {len(gaps)} missing scenarios')
    
    # Check for test types
    titles = [tc['title'].lower() for tc in test_suite['testCases']]
    
    if not any('error' in t or 'invalid' in t or 'fail' in t for t in titles):
        recs.append('Add negative/error test cases')
    
    if not any('boundary' in t or 'limit' in t or 'max' in t or 'min' in t for t in titles):
        recs.append('Add boundary test cases')
    
    if not any('concurrent' in t or 'parallel' in t or 'simultaneous' in t for t in titles):
        recs.append('Consider adding concurrency tests')
    
    return recs

def print_report(report, verbose=False):
    """Print review report to console."""
    print(f"\n{'='*50}")
    print(f"📊 Review Report: {report['testSuiteFile']}")
    print(f"{'='*50}\n")
    
    # Score with color indication
    score = report['overallScore']
    coverage = report['coverageReport']['coveragePercent']
    
    if score >= 80:
        status = "✅ GOOD"
    elif score >= 60:
        status = "⚠️ NEEDS WORK"
    else:
        status = "❌ POOR"
    
    print(f"Score: {score}/100  {status}")
    print(f"Coverage: {coverage:.1f}%")
    print(f"Test Cases: {report['testCaseCount']}")
    print()
    
    # Coverage details
    cr = report['coverageReport']
    print(f"📈 Coverage Details:")
    print(f"   Total Scenarios: {cr['totalScenarios']}")
    print(f"   Covered: {cr['coveredScenarios']}")
    print(f"   Missing: {cr['missingScenarios']}")
    print()
    
    # Gaps
    if report['gapsFound']:
        print(f"⚠️ Missing Scenarios ({len(report['gapsFound'])}):")
        for gap in report['gapsFound'][:10]:
            print(f"   • {gap}")
        if len(report['gapsFound']) > 10:
            print(f"   ... and {len(report['gapsFound']) - 10} more")
        print()
    
    # Suggestions
    if report['suggestedTestCases']:
        print(f"💡 Suggested Test Cases:")
        for tc in report['suggestedTestCases'][:3]:
            print(f"   {tc['id']}: {tc['title']}")
        print()
    
    # Recommendations
    if report['recommendations']:
        print(f"📝 Recommendations:")
        for rec in report['recommendations']:
            print(f"   → {rec}")
    
    print()

def main():
    parser = argparse.ArgumentParser(
        description='Review a test case document against project knowledge.',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  %(prog)s tests/checkout.md --project payment
  %(prog)s tests/login.md -p auth-service --format json
  %(prog)s tests/*.md -p myapp --output reports/
        """
    )
    parser.add_argument('file', help='Test case file (Markdown)')
    parser.add_argument('--project', '-p', required=True, help='Project name or ID')
    parser.add_argument('--format', '-f', choices=['text', 'json'], default='text',
                        help='Output format (default: text)')
    parser.add_argument('--output', '-o', help='Output file (default: stdout)')
    parser.add_argument('--verbose', '-v', action='store_true', help='Verbose output')
    
    args = parser.parse_args()
    
    # Load project and knowledge
    project = load_project(args.project)
    knowledge = load_knowledge(project['id'])
    
    # Parse test cases
    test_suite = parse_test_cases(args.file)
    test_suite['file'] = args.file
    
    if not test_suite['testCases']:
        print(f"Warning: No test cases found in {args.file}", file=sys.stderr)
        print("Expected format:", file=sys.stderr)
        print("  ## TC-001: Test Title", file=sys.stderr)
        print("  **Steps:**", file=sys.stderr)
        print("  1. Step one", file=sys.stderr)
        print("  **Expected Result:**", file=sys.stderr)
        print("  Expected outcome", file=sys.stderr)
        sys.exit(1)
    
    # Review
    report = review_test_suite(test_suite, knowledge)
    report['projectId'] = project['id']
    report['projectName'] = project['name']
    
    # Output
    if args.format == 'json':
        output = json.dumps(report, indent=2, default=str)
        if args.output:
            Path(args.output).write_text(output)
            print(f"Report saved to: {args.output}")
        else:
            print(output)
    else:
        print_report(report, args.verbose)
        if args.output:
            Path(args.output).write_text(json.dumps(report, indent=2, default=str))
            print(f"Report saved to: {args.output}")
    
    # Save to history
    memory_path = Path(get_memory_path())
    reviews_dir = memory_path / 'reviews'
    reviews_dir.mkdir(parents=True, exist_ok=True)
    
    history_file = reviews_dir / f"{project['id']}.jsonl"
    with open(history_file, 'a') as f:
        f.write(json.dumps({
            'file': args.file,
            'score': report['overallScore'],
            'coverage': report['coverageReport']['coveragePercent'],
            'date': report['reviewDate']
        }) + '\n')
    
    # Exit code based on score
    sys.exit(0 if report['overallScore'] >= 60 else 1)

if __name__ == '__main__':
    main()
