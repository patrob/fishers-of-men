---
paths:
  - "tests/**"
---
# Tests

- A name says the situation and the expected result.
- Unit tests touch no network and no shared state.
- Each bug fix has a test that was seen to fail first.
- End-to-end tests press real buttons. The `?debug` hook may steer or choose a chapter; it must never press the action button or finish a step.
