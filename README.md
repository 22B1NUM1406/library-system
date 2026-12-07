# Номын сангийн систем — чанар, тестлэлтийн бие даалт

Т.Манал (22B1NUM1406), МУИС · Програм хангамжийн чанар, тестлэлт

## Ажиллуулах

```bash
npm install
npm start                                  # http://localhost:3000
npm test                                   # 133 тест (node:test)
npm run coverage                           # c8 coverage → coverage/
node perf/load-test.js                     # load + stress → evidence/perf-results.*
DURATION_S=300 node perf/reliability.js    # MTBF / MTTR / Availability
```

Жишээ хэрэглэгч: `librarian@lib.mn / Librarian1`, `bat@lib.mn / Member123`, `saraa@num.edu.mn / Student123`.

## Бүтэц

| Хавтас | Агуулга |
| --- | --- |
| `src/models` | User → Member → StudentMember, Librarian; Book → ReferenceBook; Loan (төлөвийн машин) |
| `src/services` | LibraryService, AuthService, fineCalculator (цагаан хайрцаг), loanPolicy (decision table) |
| `src/lib` | Оролт шалгах, алдаа, LoginLimiter |
| `src/repositories` | Санах ойн repository |
| `public/` | Веб UI |
| `test/blackbox` | EP, BVA, Decision Table, State Transition |
| `test/whitebox` | Statement, Branch, Condition, Path |
| `test/unit`, `test/component` | Удамшил, mock/stub |
| `test/system`, `test/functional` | Sequence урсгалаар системийн тест |
| `test/security` | Authentication, Authorization, Input Validation |
| `test/regression` | Засварын дараах тест |
| `perf/` | Ачааллын болон найдвартай байдлын туршилт |
| `docs/diagrams` | Use Case, Sequence, State диаграмм |
| `evidence/` | Тестийн үр дүн (spec, JUnit XML), coverage, дэлгэцийн зураг |

Алдааны түүх git commit-уудад байна: `git log --oneline`.
