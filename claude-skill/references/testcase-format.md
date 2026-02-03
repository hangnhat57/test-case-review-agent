# Test Case Document Format

Complete guide for writing test cases in Markdown format.

## Basic Structure

```markdown
# Test Suite: {Suite Title}

{Optional description}

## TC-{ID}: {Test Case Title}

**Preconditions:**
- {Condition 1}
- {Condition 2}

**Steps:**
1. {Step 1}
2. {Step 2}
3. {Step 3}

**Expected Result:**
{Expected outcome}

**Priority:** {High|Medium|Low}

**Tags:** {tag1}, {tag2}
```

## Complete Example

```markdown
# Test Suite: User Authentication

Testing login, logout, and session management.

## TC-001: Successful Login

**Preconditions:**
- User account exists
- User is not logged in

**Steps:**
1. Navigate to login page
2. Enter valid username
3. Enter valid password
4. Click "Login" button

**Expected Result:**
- User is redirected to dashboard
- Welcome message displays username
- Session cookie is set

**Priority:** High

**Tags:** login, happy-path, authentication

---

## TC-002: Login with Invalid Password

**Preconditions:**
- User account exists

**Steps:**
1. Navigate to login page
2. Enter valid username
3. Enter invalid password
4. Click "Login" button

**Expected Result:**
- Error message: "Invalid credentials"
- User remains on login page
- No session created
- Failed attempt is logged

**Priority:** High

**Tags:** login, negative, security

---

## TC-003: Account Lockout After Failed Attempts

**Preconditions:**
- User account exists
- Account is not locked
- Max attempts = 5

**Steps:**
1. Navigate to login page
2. Enter valid username
3. Enter wrong password
4. Repeat steps 2-3 five times

**Expected Result:**
- Account is locked
- Error: "Account locked. Try again in 15 minutes"
- Lockout email sent to user
- Security event logged

**Priority:** High

**Tags:** login, security, lockout
```

## Required Sections

| Section | Required | Description |
|---------|----------|-------------|
| Title | Yes | `## TC-XXX: Title` |
| Preconditions | Recommended | Setup requirements |
| Steps | Yes | Numbered actions |
| Expected Result | Yes | What should happen |
| Priority | Optional | High/Medium/Low |
| Tags | Optional | Categorization |

## Test Case Types

### Happy Path
Normal successful flow.

```markdown
## TC-001: Successful Order Placement
**Steps:**
1. Add items to cart
2. Proceed to checkout
3. Complete payment
**Expected Result:** Order confirmed
**Tags:** happy-path, order
```

### Negative Test
Invalid inputs, failures.

```markdown
## TC-002: Order with Empty Cart
**Steps:**
1. Go to checkout with empty cart
**Expected Result:** Error "Cart is empty"
**Tags:** negative, validation
```

### Boundary Test
Edge cases, limits.

```markdown
## TC-003: Order at Maximum Quantity
**Preconditions:** Max quantity = 100
**Steps:**
1. Add 100 items (max allowed)
2. Try to add 1 more
**Expected Result:** Error "Maximum quantity reached"
**Tags:** boundary, limit
```

### Error Handling
System errors, exceptions.

```markdown
## TC-004: Order During Database Outage
**Preconditions:** Database unavailable
**Steps:**
1. Try to place order
**Expected Result:** 
- Friendly error message
- No partial data saved
- Retry option available
**Tags:** error-handling, resilience
```

### Security Test
Authentication, authorization.

```markdown
## TC-005: Access Admin Without Permission
**Preconditions:** User has standard role
**Steps:**
1. Try to access /admin
**Expected Result:** 
- 403 Forbidden
- Redirected to home
- Security event logged
**Tags:** security, authorization
```

## Best Practices

### DO ✅
- Use clear, specific titles
- Include all preconditions
- Number steps sequentially
- Specify exact expected results
- Include error message text
- Tag for categorization
- One scenario per test case

### DON'T ❌
- Skip step numbers
- Use vague results ("it works")
- Combine multiple scenarios
- Forget edge cases
- Omit error messages
- Leave preconditions implicit

## File Organization

```
testcases/
├── auth/
│   ├── login.md
│   ├── logout.md
│   └── password-reset.md
├── orders/
│   ├── create-order.md
│   ├── cancel-order.md
│   └── refund.md
└── users/
    ├── profile.md
    └── settings.md
```

## Naming Conventions

- **Files:** lowercase, hyphenated (`login-tests.md`)
- **Suites:** Title Case (`User Authentication`)
- **Test Cases:** `TC-XXX: Action Description`
- **Tags:** lowercase, hyphenated (`happy-path`, `error-handling`)
