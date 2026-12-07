// Хэрэглэгчийн загварууд. Удамшил (inheritance) ашиглана:
//   User (суурь класс)
//    ├── Member          — энгийн уншигч
//    │    └── StudentMember — оюутан уншигч (торгуулийн хөнгөлөлттэй)
//    └── Librarian       — номын санч (ном удирдана)

export class User {
  constructor({ id, name, email, passwordHash, status = 'active' }) {
    if (new.target === User) throw new Error('User бол хийсвэр класс, шууд үүсгэхгүй');
    this.id = id;
    this.name = name;
    this.email = email;
    this.passwordHash = passwordHash;
    this.status = status; // active | blocked
  }

  get role() { return 'user'; }
  get maxLoans() { return 0; }
  get loanDays() { return 0; }
  get memberType() { return 'regular'; }

  isActive() { return this.status === 'active'; }

  // Нууц үгийн hash-ийг хэзээ ч клиент рүү буцаахгүй (NFR-01)
  toJSON() {
    return { id: this.id, name: this.name, email: this.email, role: this.role, status: this.status };
  }
}

export class Member extends User {
  get role() { return 'member'; }
  get maxLoans() { return 3; }
  get loanDays() { return 14; }
}

export class StudentMember extends Member {
  get memberType() { return 'student'; }
  // Оюутан нэг ном илүү зээлж болно (эцэг классын утгыг super-ээр өргөтгөнө)
  get maxLoans() { return super.maxLoans + 1; }
}

export class Librarian extends User {
  get role() { return 'librarian'; }
  get maxLoans() { return 10; }
  get loanDays() { return 30; }
}

export function createUser(data) {
  switch (data.role) {
    case 'librarian': return new Librarian(data);
    case 'student': return new StudentMember(data);
    case 'member': return new Member(data);
    default: throw new Error(`Тодорхойгүй эрх: ${data.role}`);
  }
}
