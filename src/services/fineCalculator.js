// Торгууль тооцоолох (FR-09). Цагаан хайрцагны тестийн гол функц.
export const DAILY_RATE = 500;     // хоног тутам 500₮
export const DAMAGE_FEE = 10000;   // гэмтээсэн бол 10,000₮
export const MAX_FINE = 20000;     // нэг зээлийн торгуулийн дээд хэмжээ

export function calculateFine(daysLate, memberType, damaged) {
  let fine = 0;                                          // S1
  if (daysLate > 0) {                                    // D1
    fine = daysLate * DAILY_RATE;                        // S2
    if (memberType === 'student' && daysLate <= 7) {     // D2 (C1 && C2)
      fine = fine / 2;                                   // S3
    }
  }
  if (damaged) {                                         // D3
    fine += DAMAGE_FEE;                                  // S4
  }
  if (fine > MAX_FINE) {                                 // D4
    fine = MAX_FINE;                                     // S5
  }
  return fine;                                           // S6
}
