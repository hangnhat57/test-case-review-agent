# Troubleshooting

Common issues and solutions when using the Test Case Review skill.

## Setup Issues

### "No projects found"

**Cause:** No projects have been created yet.

**Solution:**
```bash
python scripts/setup_project.py myproject https://github.com/org/repo.git
```

### "Project not found"

**Cause:** Typo in project name or project doesn't exist.

**Solution:**
```bash
# List available projects
ls memory/projects/

# Or check projects.json
cat memory/projects.json | jq '.[].name'
```

### "No knowledge found"

**Cause:** Learning step was skipped or failed.

**Solution:**
```bash
# Re-run learning
python scripts/setup_project.py myproject --skip-learn  # if project exists
python scripts/learn.py myproject  # to learn again
```

## Review Issues

### "No test cases found"

**Cause:** Test case file doesn't match expected format.

**Expected format:**
```markdown
## TC-001: Test Title
**Steps:**
1. Step one
2. Step two
**Expected Result:**
Expected outcome
```

**Check:**
- Headings use `##` (H2)
- Steps are numbered (`1.`, `2.`)
- Sections use `**bold:**` format

### Low coverage score despite many tests

**Causes:**
1. Test cases don't match learned scenarios
2. Keywords don't overlap
3. Knowledge base is incomplete

**Solutions:**
1. Check what scenarios exist:
   ```bash
   python scripts/search.py myproject "login"
   ```

2. Re-learn with more repos:
   ```bash
   python scripts/setup_project.py myproject https://github.com/org/another-repo.git
   ```

3. Check test case wording matches code terminology

### Score seems too low/high

**Scoring factors:**
- Coverage percentage (main factor)
- Number of test cases (penalty if < 5)
- Negative test ratio (penalty if < 30%)

**Debug:**
```bash
python scripts/review.py tests/file.md --project myproject --format json | jq '.coverageReport'
```

## Environment Issues

### API key errors

**For Anthropic:**
```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

**For OpenAI:**
```bash
export OPENAI_API_KEY=sk-...
export LLM_PROVIDER=openai
```

### Git clone fails

**Causes:**
1. Invalid URL
2. Private repo without auth
3. Network issues

**Solutions:**
```bash
# Verify URL works
git clone https://github.com/org/repo.git /tmp/test-clone

# For private repos, use token
git clone https://TOKEN@github.com/org/repo.git
```

### Memory path issues

**Default:** `./memory`

**Custom:**
```bash
export TC_REVIEW_MEMORY=/path/to/memory
```

## Performance Issues

### Learning takes too long

**Cause:** Large codebase with many files.

**Solutions:**
1. Use shallow clone (default)
2. Exclude large directories:
   - `node_modules/` (auto-excluded)
   - `vendor/` (auto-excluded)
   - `dist/` (auto-excluded)

### Review is slow

**Cause:** Complex test file or large knowledge base.

**Solutions:**
1. Split large test files
2. Review one feature at a time
3. Use `--format json` for faster output

## Output Issues

### Report not saving

**Check:**
```bash
# Ensure directory exists
mkdir -p reports/

# Check write permissions
touch reports/test.txt && rm reports/test.txt
```

### JSON parse errors

**Cause:** Non-JSON output mixed with JSON.

**Solution:**
```bash
# Redirect only JSON
python scripts/review.py tests/file.md -p project -f json 2>/dev/null
```

## Getting Help

### Debug mode

Add verbose logging:
```bash
python scripts/review.py tests/file.md -p project --verbose
```

### Check versions

```bash
python --version  # Requires Python 3.8+
```

### View skill info

```bash
cat SKILL.md
```
