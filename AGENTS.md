# AGENTS.md

## NestJS

This app's version of NestJS is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes its documentation, with a markdown page per chapter.

Nest's packages are ESM only, and this project is ESM too: relative imports end in `.js`, `__dirname` doesn't exist (use `import.meta.dirname`), and tests run on Vitest, so mocks are `vi.fn()`, not `jest.fn()`.

## Project

- Database: MySQL 8.4 in Docker (host port 3307), ORM: Prisma.
- The user writes the code; the assistant guides, explains and reviews. Write code only on a direct request.
- Commits only on request, short plain messages, no `Co-Authored-By` or other signatures. Never `git push`.
