# Test Case Document Format

Guide for writing test cases in Markdown format that the agent can parse and review.

## Basic Structure

```markdown
# Test Suite: {Suite Title}

{Optional suite description}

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
# Test Suite: Payment Checkout Flow

Testing the complete payment flow including card validation, 
processing, and error handling.

## TC-001: Successful Credit Card Payment

**Preconditions:**
- User is logged in
- Cart contains at least 1 item
- User has valid credit card on file

**Steps:**
1. Navigate to checkout page
2. Select existing credit card
3. Enter CVV
4. Click "Pay Now" button
5. Wait for confirmation

**Expected Result:**
- Payment is processed successfully
- Order confirmation page is displayed
- Confirmation email is sent
- Order appears in order history

**Priority:** High

**Tags:** payment, happy-path, credit-card

---

## TC-002: Payment with Invalid Card Number

**Preconditions:**
- User is logged in
- Cart contains items

**Steps:**
1. Navigate to checkout
2. Enter invalid card number (1234567890)
3. Enter valid expiry date
4. Enter valid CVV
5. Click "Pay Now"

**Expected Result:**
- Error message: "Invalid card number"
- User remains on checkout page
- Card field is highlighted in red
- No payment is processed

**Priority:** High

**Tags:** payment, negative, validation

---

## TC-003: Payment Timeout Handling

**Preconditions:**
- User at checkout with valid card
- Payment gateway is slow (>30s response)

**Steps:**
1. Enter valid card details
2. Click "Pay Now"
3. Wait for timeout (30 seconds)

**Expected Result:**
- Timeout error message displayed
- Option to retry payment
- No duplicate charges
- Transaction logged for review

**Priority:** Medium

**Tags:** payment, error-handling, timeout
```

## Supported Sections

| Section | Required | Format |
|---------|----------|--------|
| Title (H2) | Yes | `## TC-XXX: Title` |
| Preconditions | No | Bullet list |
| Steps | Yes | Numbered list |
| Expected Result | Yes | Text or bullet list |
| Priority | No | High/Medium/Low |
| Tags | No | Comma-separated |

## Parsing Rules

1. **Test Suite Title**: First H1 (`# Test Suite: ...`)
2. **Test Cases**: Each H2 starting with `TC-` or `## `
3. **Sections**: Bold headers (`**Preconditions:**`, etc.)
4. **Lists**: Markdown bullets (`-`) or numbers (`1.`)

## Best Practices

### DO ✅
- Use clear, specific titles
- Include all preconditions
- Number steps sequentially
- Be specific about expected results
- Tag for categorization

### DON'T ❌
- Skip step numbers
- Use vague expected results ("it works")
- Combine multiple scenarios in one TC
- Forget error messages text

## Test Case Types

### Happy Path
```markdown
## TC-001: Successful Login
**Steps:**
1. Enter valid username
2. Enter valid password
3. Click Login
**Expected Result:** Dashboard displayed
**Tags:** happy-path, login
```

### Negative Test
```markdown
## TC-002: Login with Wrong Password
**Steps:**
1. Enter valid username
2. Enter wrong password
3. Click Login
**Expected Result:** Error "Invalid credentials"
**Tags:** negative, login, security
```

### Boundary Test
```markdown
## TC-003: Password at Maximum Length
**Preconditions:** Max password length is 128 chars
**Steps:**
1. Enter username
2. Enter 128-character password
3. Click Login
**Expected Result:** Login successful
**Tags:** boundary, login
```

### Error Handling
```markdown
## TC-004: Login During Server Outage
**Preconditions:** Server is unavailable
**Steps:**
1. Enter credentials
2. Click Login
**Expected Result:** Error "Service unavailable, please try later"
**Tags:** error-handling, login
```

## File Organization

```
testcases/
├── auth/
│   ├── login.md
│   └── registration.md
├── payment/
│   ├── checkout.md
│   └── refund.md
└── user/
    ├── profile.md
    └── settings.md
```

## Tips for Better Reviews

1. **Be Specific**: Include exact error messages, field names
2. **Cover Scenarios**: Happy + Negative + Boundary + Error
3. **Link to Requirements**: Reference user stories or specs
4. **Group Related Tests**: Use consistent file organization
5. **Update Regularly**: Keep test cases in sync with code changes
