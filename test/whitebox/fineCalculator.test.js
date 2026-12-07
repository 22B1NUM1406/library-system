// Цагаан хайрцагны тестлэл — нэг функц (calculateFine) дээр 4 аргыг харьцуулна.
// Хяналтын урсгал:  D1: daysLate > 0   D2: (C1: student) && (C2: daysLate <= 7)
//                   D3: damaged        D4: fine > MAX_FINE
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { calculateFine } from '../../src/services/fineCalculator.js';

describe('Statement Coverage (бүх мөр нэг удаа)', () => {
  // Нэг тестээр S1..S6 бүгдийг дайрна: хоцорсон оюутан, гэмтээсэн, дээд хязгаар давна
  test('TC-WB-01 S1–S6: оюутан 7 хоног хоцорч гэмтээсэн → 1750+10000', () => {
    assert.equal(calculateFine(7, 'student', true), 11750);
  });
  test('TC-WB-02 S5: дээд хязгаарт тулна (40 хоног, гэмтэлтэй)', () => {
    assert.equal(calculateFine(40, 'regular', true), 20000);
  });
});

describe('Branch Coverage (шийдвэр бүрийн True/False)', () => {
  test('TC-WB-03 D1=F, D3=F, D4=F: хугацаандаа, гэмтэлгүй → 0', () => {
    assert.equal(calculateFine(0, 'regular', false), 0);
  });
  test('TC-WB-04 D1=T, D2=F, D3=F, D4=F: энгийн уншигч 3 хоног → 1500', () => {
    assert.equal(calculateFine(3, 'regular', false), 1500);
  });
  test('TC-WB-05 D1=T, D2=T, D3=T, D4=F', () => {
    assert.equal(calculateFine(2, 'student', true), 10500);
  });
  test('TC-WB-06 D4=T: 50 хоног → 20000', () => {
    assert.equal(calculateFine(50, 'regular', false), 20000);
  });
});

describe('Condition Coverage (C1, C2 тус бүр T/F)', () => {
  test('TC-WB-07 C1=T, C2=T → хөнгөлөлттэй', () => {
    assert.equal(calculateFine(5, 'student', false), 1250);
  });
  test('TC-WB-08 C1=T, C2=F → хөнгөлөлтгүй (8 хоног)', () => {
    assert.equal(calculateFine(8, 'student', false), 4000);
  });
  test('TC-WB-09 C1=F, C2=T → хөнгөлөлтгүй', () => {
    assert.equal(calculateFine(5, 'regular', false), 2500);
  });
  test('TC-WB-10 C1=F, C2=F → хөнгөлөлтгүй', () => {
    assert.equal(calculateFine(10, 'regular', false), 5000);
  });
});

describe('Path Coverage (боломжит бүх зам)', () => {
  // Онолын зам: D1=F → D3(2)×D4(2) = 4;  D1=T → D2(2)×D3(2)×D4(2) = 8;  нийт 12.
  // Боломжгүй (infeasible) зам 4:
  //   D1=F, D4=T (2 зам): fine ≤ 10000 < 20000
  //   D2=T, D4=T (2 зам): fine ≤ 7·500/2 + 10000 = 11750 < 20000
  // → боломжтой 8 зам бүгдийг тестэлнэ.
  const paths = [
    ['P1 D1F D3F D4F', [0, 'regular', false], 0],
    ['P2 D1F D3T D4F', [0, 'regular', true], 10000],
    ['P3 D1T D2F D3F D4F', [4, 'regular', false], 2000],
    ['P4 D1T D2F D3F D4T', [41, 'regular', false], 20000],
    ['P5 D1T D2F D3T D4F', [4, 'regular', true], 12000],
    ['P6 D1T D2F D3T D4T', [30, 'regular', true], 20000],
    ['P7 D1T D2T D3F D4F', [6, 'student', false], 1500],
    ['P8 D1T D2T D3T D4F', [6, 'student', true], 11500],
  ];
  paths.forEach(([name, args, expected], i) => {
    test(`TC-WB-${String(11 + i).padStart(2, '0')} ${name}`, () => {
      assert.equal(calculateFine(...args), expected);
    });
  });
});
