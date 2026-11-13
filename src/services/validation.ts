export function getTodayDateStr(): string {
  // Format today's date in Asia/Kolkata (YYYY-MM-DD)
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

export function getDisplayTodayLabel(): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return getTodayDateStr();
  }
}

export function validateIndianPhone(phone: string): { valid: boolean; formatted: string; error?: string } {
  if (!phone) return { valid: false, formatted: '', error: 'Phone number is required' };
  const cleaned = phone.replace(/\D/g, '');
  const match = cleaned.match(/^(?:91)?([6-9]\d{9})$/);
  if (!match) {
    return {
      valid: false,
      formatted: phone,
      error: 'Enter a valid 10-digit Indian mobile number (e.g. +91 98450 12345 or 9845012345)',
    };
  }
  const num = match[1];
  return {
    valid: true,
    formatted: `+91 ${num.slice(0, 5)} ${num.slice(5)}`,
  };
}

export function validateIndianPincode(pincode: string): { valid: boolean; error?: string } {
  if (!pincode) return { valid: false, error: 'PIN code is required' };
  const cleaned = pincode.trim();
  if (!/^[1-9][0-9]{5}$/.test(cleaned)) {
    return { valid: false, error: 'Enter a valid 6-digit Indian PIN code (e.g. 560034)' };
  }
  return { valid: true };
}

export function validateEmail(email: string): { valid: boolean; error?: string } {
  if (!email) return { valid: false, error: 'Email address is required' };
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!regex.test(email.trim())) {
    return { valid: false, error: 'Enter a valid email address (e.g. name@agency.in)' };
  }
  return { valid: true };
}

export function validateGSTIN(gstin: string): { valid: boolean; error?: string } {
  if (!gstin) return { valid: true };
  const regex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  if (!regex.test(gstin.trim().toUpperCase())) {
    return { valid: false, error: 'Invalid GSTIN format (e.g. 29ABCDE1234F1Z5)' };
  }
  return { valid: true };
}

export function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const hrs = Math.floor(wrapped / 60);
  const mins = wrapped % 60;
  return `${hrs < 10 ? '0' : ''}${hrs}:${mins < 10 ? '0' : ''}${mins}`;
}

export function calculateEndTime(startTime: string, durationMinutes: number): string {
  const total = timeToMinutes(startTime) + durationMinutes;
  return minutesToTime(total);
}

export function parseShiftHours(shiftStr: string): { startMinutes: number; endMinutes: number } | null {
  const match = shiftStr.match(/(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})/);
  if (!match) return null;
  const start = timeToMinutes(match[1]);
  let end = timeToMinutes(match[2]);
  if (end <= start) end += 1440; // overnight shift e.g. 20:00 - 08:00
  return { startMinutes: start, endMinutes: end };
}

export function slugifyId(prefix: string, raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${clean || 'item'}-${Date.now().toString(36)}-${rand}`;
}
