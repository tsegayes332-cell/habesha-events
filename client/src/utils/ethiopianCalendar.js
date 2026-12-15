const ethMonthsEn = [
  'Meskerem',
  'Tikimt',
  'Hidar',
  'Tahsas',
  'Tir',
  'Yekatit',
  'Megabit',
  'Miazia',
  'Ginbot',
  'Sene',
  'Hamle',
  'Nehase',
  'Pagume',
];

const ethMonthsAm = [
  'መስከረም',
  'ጥቅምት',
  'ኅዳር',
  'ታሕሳስ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሐምሌ',
  'ነሐሴ',
  'ጳጉሜ',
];

export const isGregorianLeapYear = (year) => {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
};

export const getEthiopianNewYear = (gregorianYear) => {
  const newYearDay = isGregorianLeapYear(gregorianYear + 1) ? 12 : 11;
  return Date.UTC(gregorianYear, 8, newYearDay);
};

// Events take place in Ethiopia, so dates and times are always shown in Addis Ababa
// time (UTC+3, no daylight saving), whatever time zone the visitor's device uses.
export const EVENT_TIME_ZONE = 'Africa/Addis_Ababa';
const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;

const parseDate = (value) => {
  if (value instanceof Date) return value;
  return new Date(value);
};

export const getEthiopianDate = (date = new Date()) => {
  // Shift to EAT and read the UTC fields, so the calendar day is the Addis Ababa day.
  const eat = new Date(parseDate(date).getTime() + EAT_OFFSET_MS);
  const gregorianYear = eat.getUTCFullYear();
  const utcDay = Date.UTC(gregorianYear, eat.getUTCMonth(), eat.getUTCDate());

  let ethYear;
  let yearStartUtc;
  const currentEthNewYear = getEthiopianNewYear(gregorianYear);

  if (utcDay >= currentEthNewYear) {
    ethYear = gregorianYear - 7;
    yearStartUtc = currentEthNewYear;
  } else {
    ethYear = gregorianYear - 8;
    yearStartUtc = getEthiopianNewYear(gregorianYear - 1);
  }

  const dayOffset = Math.floor((utcDay - yearStartUtc) / 86400000);
  const monthIndex = Math.floor(dayOffset / 30);
  const day = (dayOffset % 30) + 1;

  return {
    day,
    monthIndex,
    year: ethYear,
  };
};

export const getEthiopianMonthName = (monthIndex, locale = 'en') => {
  if (locale?.startsWith('am')) {
    return ethMonthsAm[monthIndex] || ethMonthsAm[0];
  }
  return ethMonthsEn[monthIndex] || ethMonthsEn[0];
};

export const formatEthiopianDate = (date = new Date(), locale = 'en') => {
  const ethDate = getEthiopianDate(date);
  const monthName = getEthiopianMonthName(ethDate.monthIndex, locale);

  if (locale?.startsWith('am')) {
    return `${ethDate.day} ${monthName} ${ethDate.year} ዓ.ም.`;
  }

  return `${monthName} ${ethDate.day}, ${ethDate.year} EC`;
};

export const formatEthiopianDateShort = (date = new Date(), locale = 'en') => {
  const ethDate = getEthiopianDate(date);
  const monthName = getEthiopianMonthName(ethDate.monthIndex, locale);

  if (locale?.startsWith('am')) {
    return `${ethDate.day} ${monthName}`;
  }

  return `${monthName} ${ethDate.day}`;
};

export const formatEthiopianTime = (date = new Date(), locale = 'en') => {
  const parsedDate = parseDate(date);
  const intlLocale = locale?.startsWith('am') ? 'am-ET' : 'en-US';
  return new Intl.DateTimeFormat(intlLocale, {
    hour: 'numeric',
    minute: 'numeric',
    hour12: !locale?.startsWith('am'),
    timeZone: EVENT_TIME_ZONE,
  }).format(parsedDate);
};
