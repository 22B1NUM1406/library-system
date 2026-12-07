// Зээлийн бичлэг ба түүний төлөвийн машин (State Transition).
//
//   ACTIVE ──renew──▶ ACTIVE (1 удаа)
//   ACTIVE ──markOverdue──▶ OVERDUE
//   ACTIVE | OVERDUE ──return──▶ RETURNED   (эцсийн төлөв)
//   ACTIVE | OVERDUE ──markLost──▶ LOST     (эцсийн төлөв)

export const LoanStatus = Object.freeze({
  ACTIVE: 'ACTIVE',
  OVERDUE: 'OVERDUE',
  RETURNED: 'RETURNED',
  LOST: 'LOST',
});

const TRANSITIONS = {
  ACTIVE: { renew: 'ACTIVE', markOverdue: 'OVERDUE', return: 'RETURNED', markLost: 'LOST' },
  OVERDUE: { return: 'RETURNED', markLost: 'LOST' },
  RETURNED: {},
  LOST: {},
};

export const MAX_RENEWALS = 1;
const DAY_MS = 24 * 60 * 60 * 1000;

export class Loan {
  constructor({ id, userId, bookId, borrowedAt, dueAt, status = LoanStatus.ACTIVE, renewCount = 0 }) {
    this.id = id;
    this.userId = userId;
    this.bookId = bookId;
    this.borrowedAt = new Date(borrowedAt);
    this.dueAt = new Date(dueAt);
    this.status = status;
    this.renewCount = renewCount;
    this.returnedAt = null;
    this.fine = 0;
  }

  canTransition(action) {
    return Boolean(TRANSITIONS[this.status][action]);
  }

  transition(action) {
    const next = TRANSITIONS[this.status][action];
    if (!next) throw new Error(`${this.status} төлөвөөс "${action}" үйлдэл хийх боломжгүй`);
    this.status = next;
    return next;
  }

  renew(days) {
    if (this.renewCount >= MAX_RENEWALS) throw new Error('Сунгах эрх дууссан');
    this.transition('renew');
    this.renewCount += 1;
    this.dueAt = new Date(this.dueAt.getTime() + days * DAY_MS);
  }

  // Хугацаа хэтэрсэн бүтэн хоногийн тоо
  daysLate(now) {
    const diff = now.getTime() - this.dueAt.getTime();
    return Math.floor(diff / DAY_MS);
  }

  toJSON() {
    return {
      id: this.id, userId: this.userId, bookId: this.bookId, status: this.status,
      borrowedAt: this.borrowedAt.toISOString(), dueAt: this.dueAt.toISOString(),
      returnedAt: this.returnedAt ? this.returnedAt.toISOString() : null,
      renewCount: this.renewCount, fine: this.fine,
    };
  }
}

export { DAY_MS };
