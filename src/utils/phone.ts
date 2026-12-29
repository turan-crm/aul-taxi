/**
 * Форматирование и валидация номера телефона Казахстана в формате +7.
 */
export function extractKzDigits(input: string): string {
  let digits = input.replace(/\D/g, '');
  if (!digits) return '7';
  if (digits.startsWith('8') && digits.length >= 1) {
    digits = '7' + digits.slice(1);
  }
  if (!digits.startsWith('7')) {
    digits = '7' + digits;
  }
  return digits.slice(0, 11);
}

export function formatKzPhone(input: string): string {
  const digits = extractKzDigits(input);
  const rest = digits.slice(1); // up to 10 digits

  let result = '+7';
  if (rest.length > 0) {
    result += ` (${rest.slice(0, 3)}`;
  }
  if (rest.length >= 3) {
    result += ')';
  }
  if (rest.length > 3) {
    result += ` ${rest.slice(3, 6)}`;
  }
  if (rest.length > 6) {
    result += `-${rest.slice(6, 8)}`;
  }
  if (rest.length > 8) {
    result += `-${rest.slice(8, 10)}`;
  }
  return result;
}

export function isValidKzPhone(input: string): boolean {
  const digits = extractKzDigits(input);
  return digits.length === 11 && digits.startsWith('7');
}
