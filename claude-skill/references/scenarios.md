# Test Scenario Types

Reference for different types of test scenarios to ensure comprehensive coverage.

## Scenario Categories

### 1. Happy Path (Positive)
Normal, expected successful flows.

**Examples:**
- User logs in with correct credentials
- Order placed with valid payment
- File uploaded successfully
- Search returns expected results

**Coverage Goal:** 100% of main user journeys

### 2. Negative Tests
Invalid inputs, expected failures.

**Examples:**
- Login with wrong password
- Submit form with missing required fields
- Upload file exceeding size limit
- Access resource without permission

**Coverage Goal:** All validation rules covered

### 3. Boundary Tests
Edge cases at limits.

**Examples:**
- Input at minimum length (1 char)
- Input at maximum length (255 chars)
- Quantity at 0
- Quantity at max (e.g., 9999)
- Date at start of range
- Date at end of range

**Coverage Goal:** All numeric/string limits tested

### 4. Error Handling
System errors, exceptions.

**Examples:**
- Database connection timeout
- Third-party API failure
- Network disconnection
- Out of memory
- Disk full

**Coverage Goal:** All error types have graceful handling

### 5. Security Tests
Authentication, authorization, injection.

**Examples:**
- SQL injection attempts
- XSS in input fields
- CSRF token validation
- Role-based access control
- Session hijacking prevention

**Coverage Goal:** OWASP Top 10 covered

### 6. Concurrency Tests
Parallel operations, race conditions.

**Examples:**
- Two users edit same record
- Simultaneous payments
- Parallel file uploads
- Concurrent database writes

**Coverage Goal:** Critical sections protected

### 7. Performance Tests
Load, stress, capacity.

**Examples:**
- Page load under 2 seconds
- 1000 concurrent users
- Large file processing
- Bulk data import

**Coverage Goal:** SLAs defined and tested

### 8. Usability Tests
User experience, accessibility.

**Examples:**
- Keyboard navigation
- Screen reader compatibility
- Error message clarity
- Mobile responsiveness

**Coverage Goal:** WCAG compliance

## Scenario Coverage Matrix

| Feature | Happy | Negative | Boundary | Error | Security |
|---------|-------|----------|----------|-------|----------|
| Login | ✓ | ✓ | ✓ | ✓ | ✓ |
| Registration | ✓ | ✓ | ✓ | ✓ | ✓ |
| Payment | ✓ | ✓ | ✓ | ✓ | ✓ |
| Search | ✓ | ✓ | ✓ | ✓ | - |
| File Upload | ✓ | ✓ | ✓ | ✓ | ✓ |

## Common Gaps

### Often Missed Scenarios

1. **Timeout handling** - Network delays, API timeouts
2. **Empty states** - No data, first-time user
3. **Concurrent access** - Race conditions
4. **Browser back button** - Navigation edge cases
5. **Session expiry** - Token refresh, re-auth
6. **Partial failures** - Some operations succeed, some fail
7. **Data migration** - Legacy data handling
8. **Internationalization** - Unicode, RTL, date formats

### Red Flags in Test Coverage

- No negative tests
- No boundary tests
- No error handling tests
- Only happy path covered
- No security scenarios
- No performance criteria
- Missing edge cases
