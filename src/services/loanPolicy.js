// Ном зээлэх эрхийн дүрэм (FR-06). Decision Table тестийн гол функц.
export const FINE_LIMIT = 5000; // төлөгдөөгүй торгууль үүнээс их бол зээлэхгүй

export function canBorrow({ user, book, activeLoanCount, unpaidFines }) {
  if (!user.isActive()) return { allowed: false, reason: 'ACCOUNT_BLOCKED' };
  if (!book.isLoanable()) return { allowed: false, reason: 'NOT_LOANABLE' };
  if (!book.hasAvailableCopy()) return { allowed: false, reason: 'NO_COPY' };
  // DEF-01 засвар: ">" байсныг ">=" болгов (max-д хүрсэн үед дахин зээлүүлэхгүй)
  if (activeLoanCount >= user.maxLoans) return { allowed: false, reason: 'LOAN_LIMIT' };
  if (unpaidFines > FINE_LIMIT) return { allowed: false, reason: 'UNPAID_FINES' };
  return { allowed: true, reason: null };
}
