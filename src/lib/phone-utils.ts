/**
 * International phone number utilities for E.164 format support.
 * Includes full country code list, parsing, validation, and search.
 *
 * Default country: customize via {{DEFAULT_COUNTRY_CODE}} placeholder.
 */

export interface CountryCode {
  code: string;
  dialCode: string;
  name: string;
  flag: string;
  priority?: boolean;
}

// Comprehensive list of country codes with flags.
// Priority countries appear at the top of phone input dropdowns.
// TODO: Customize priority countries for your clinic's region.
export const COUNTRY_CODES: CountryCode[] = [
  // Priority countries (shown at top) -- customize for your region
  { code: "US", dialCode: "+1", name: "United States", flag: "\u{1F1FA}\u{1F1F8}", priority: true },
  { code: "GB", dialCode: "+44", name: "United Kingdom", flag: "\u{1F1EC}\u{1F1E7}", priority: true },
  { code: "DE", dialCode: "+49", name: "Germany", flag: "\u{1F1E9}\u{1F1EA}", priority: true },
  { code: "FR", dialCode: "+33", name: "France", flag: "\u{1F1EB}\u{1F1F7}", priority: true },
  { code: "AU", dialCode: "+61", name: "Australia", flag: "\u{1F1E6}\u{1F1FA}", priority: true },

  // All other countries (alphabetical)
  { code: "AF", dialCode: "+93", name: "Afghanistan", flag: "\u{1F1E6}\u{1F1EB}" },
  { code: "AL", dialCode: "+355", name: "Albania", flag: "\u{1F1E6}\u{1F1F1}" },
  { code: "DZ", dialCode: "+213", name: "Algeria", flag: "\u{1F1E9}\u{1F1FF}" },
  { code: "AD", dialCode: "+376", name: "Andorra", flag: "\u{1F1E6}\u{1F1E9}" },
  { code: "AO", dialCode: "+244", name: "Angola", flag: "\u{1F1E6}\u{1F1F4}" },
  { code: "AR", dialCode: "+54", name: "Argentina", flag: "\u{1F1E6}\u{1F1F7}" },
  { code: "AM", dialCode: "+374", name: "Armenia", flag: "\u{1F1E6}\u{1F1F2}" },
  { code: "AT", dialCode: "+43", name: "Austria", flag: "\u{1F1E6}\u{1F1F9}" },
  { code: "AZ", dialCode: "+994", name: "Azerbaijan", flag: "\u{1F1E6}\u{1F1FF}" },
  { code: "BH", dialCode: "+973", name: "Bahrain", flag: "\u{1F1E7}\u{1F1ED}" },
  { code: "BD", dialCode: "+880", name: "Bangladesh", flag: "\u{1F1E7}\u{1F1E9}" },
  { code: "BY", dialCode: "+375", name: "Belarus", flag: "\u{1F1E7}\u{1F1FE}" },
  { code: "BE", dialCode: "+32", name: "Belgium", flag: "\u{1F1E7}\u{1F1EA}" },
  { code: "BZ", dialCode: "+501", name: "Belize", flag: "\u{1F1E7}\u{1F1FF}" },
  { code: "BJ", dialCode: "+229", name: "Benin", flag: "\u{1F1E7}\u{1F1EF}" },
  { code: "BT", dialCode: "+975", name: "Bhutan", flag: "\u{1F1E7}\u{1F1F9}" },
  { code: "BO", dialCode: "+591", name: "Bolivia", flag: "\u{1F1E7}\u{1F1F4}" },
  { code: "BA", dialCode: "+387", name: "Bosnia and Herzegovina", flag: "\u{1F1E7}\u{1F1E6}" },
  { code: "BW", dialCode: "+267", name: "Botswana", flag: "\u{1F1E7}\u{1F1FC}" },
  { code: "BR", dialCode: "+55", name: "Brazil", flag: "\u{1F1E7}\u{1F1F7}" },
  { code: "BN", dialCode: "+673", name: "Brunei", flag: "\u{1F1E7}\u{1F1F3}" },
  { code: "BG", dialCode: "+359", name: "Bulgaria", flag: "\u{1F1E7}\u{1F1EC}" },
  { code: "BF", dialCode: "+226", name: "Burkina Faso", flag: "\u{1F1E7}\u{1F1EB}" },
  { code: "BI", dialCode: "+257", name: "Burundi", flag: "\u{1F1E7}\u{1F1EE}" },
  { code: "KH", dialCode: "+855", name: "Cambodia", flag: "\u{1F1F0}\u{1F1ED}" },
  { code: "CM", dialCode: "+237", name: "Cameroon", flag: "\u{1F1E8}\u{1F1F2}" },
  { code: "CA", dialCode: "+1", name: "Canada", flag: "\u{1F1E8}\u{1F1E6}" },
  { code: "CV", dialCode: "+238", name: "Cape Verde", flag: "\u{1F1E8}\u{1F1FB}" },
  { code: "CF", dialCode: "+236", name: "Central African Republic", flag: "\u{1F1E8}\u{1F1EB}" },
  { code: "TD", dialCode: "+235", name: "Chad", flag: "\u{1F1F9}\u{1F1E9}" },
  { code: "CL", dialCode: "+56", name: "Chile", flag: "\u{1F1E8}\u{1F1F1}" },
  { code: "CN", dialCode: "+86", name: "China", flag: "\u{1F1E8}\u{1F1F3}" },
  { code: "CO", dialCode: "+57", name: "Colombia", flag: "\u{1F1E8}\u{1F1F4}" },
  { code: "KM", dialCode: "+269", name: "Comoros", flag: "\u{1F1F0}\u{1F1F2}" },
  { code: "CG", dialCode: "+242", name: "Congo", flag: "\u{1F1E8}\u{1F1EC}" },
  { code: "CD", dialCode: "+243", name: "Congo (DRC)", flag: "\u{1F1E8}\u{1F1E9}" },
  { code: "CR", dialCode: "+506", name: "Costa Rica", flag: "\u{1F1E8}\u{1F1F7}" },
  { code: "HR", dialCode: "+385", name: "Croatia", flag: "\u{1F1ED}\u{1F1F7}" },
  { code: "CU", dialCode: "+53", name: "Cuba", flag: "\u{1F1E8}\u{1F1FA}" },
  { code: "CY", dialCode: "+357", name: "Cyprus", flag: "\u{1F1E8}\u{1F1FE}" },
  { code: "CZ", dialCode: "+420", name: "Czech Republic", flag: "\u{1F1E8}\u{1F1FF}" },
  { code: "DK", dialCode: "+45", name: "Denmark", flag: "\u{1F1E9}\u{1F1F0}" },
  { code: "DJ", dialCode: "+253", name: "Djibouti", flag: "\u{1F1E9}\u{1F1EF}" },
  { code: "DO", dialCode: "+1", name: "Dominican Republic", flag: "\u{1F1E9}\u{1F1F4}" },
  { code: "EC", dialCode: "+593", name: "Ecuador", flag: "\u{1F1EA}\u{1F1E8}" },
  { code: "EG", dialCode: "+20", name: "Egypt", flag: "\u{1F1EA}\u{1F1EC}" },
  { code: "SV", dialCode: "+503", name: "El Salvador", flag: "\u{1F1F8}\u{1F1FB}" },
  { code: "GQ", dialCode: "+240", name: "Equatorial Guinea", flag: "\u{1F1EC}\u{1F1F6}" },
  { code: "ER", dialCode: "+291", name: "Eritrea", flag: "\u{1F1EA}\u{1F1F7}" },
  { code: "EE", dialCode: "+372", name: "Estonia", flag: "\u{1F1EA}\u{1F1EA}" },
  { code: "SZ", dialCode: "+268", name: "Eswatini", flag: "\u{1F1F8}\u{1F1FF}" },
  { code: "ET", dialCode: "+251", name: "Ethiopia", flag: "\u{1F1EA}\u{1F1F9}" },
  { code: "FJ", dialCode: "+679", name: "Fiji", flag: "\u{1F1EB}\u{1F1EF}" },
  { code: "FI", dialCode: "+358", name: "Finland", flag: "\u{1F1EB}\u{1F1EE}" },
  { code: "GA", dialCode: "+241", name: "Gabon", flag: "\u{1F1EC}\u{1F1E6}" },
  { code: "GM", dialCode: "+220", name: "Gambia", flag: "\u{1F1EC}\u{1F1F2}" },
  { code: "GE", dialCode: "+995", name: "Georgia", flag: "\u{1F1EC}\u{1F1EA}" },
  { code: "GH", dialCode: "+233", name: "Ghana", flag: "\u{1F1EC}\u{1F1ED}" },
  { code: "GR", dialCode: "+30", name: "Greece", flag: "\u{1F1EC}\u{1F1F7}" },
  { code: "GT", dialCode: "+502", name: "Guatemala", flag: "\u{1F1EC}\u{1F1F9}" },
  { code: "GN", dialCode: "+224", name: "Guinea", flag: "\u{1F1EC}\u{1F1F3}" },
  { code: "GW", dialCode: "+245", name: "Guinea-Bissau", flag: "\u{1F1EC}\u{1F1FC}" },
  { code: "GY", dialCode: "+592", name: "Guyana", flag: "\u{1F1EC}\u{1F1FE}" },
  { code: "HT", dialCode: "+509", name: "Haiti", flag: "\u{1F1ED}\u{1F1F9}" },
  { code: "HN", dialCode: "+504", name: "Honduras", flag: "\u{1F1ED}\u{1F1F3}" },
  { code: "HK", dialCode: "+852", name: "Hong Kong", flag: "\u{1F1ED}\u{1F1F0}" },
  { code: "HU", dialCode: "+36", name: "Hungary", flag: "\u{1F1ED}\u{1F1FA}" },
  { code: "IS", dialCode: "+354", name: "Iceland", flag: "\u{1F1EE}\u{1F1F8}" },
  { code: "IN", dialCode: "+91", name: "India", flag: "\u{1F1EE}\u{1F1F3}" },
  { code: "ID", dialCode: "+62", name: "Indonesia", flag: "\u{1F1EE}\u{1F1E9}" },
  { code: "IR", dialCode: "+98", name: "Iran", flag: "\u{1F1EE}\u{1F1F7}" },
  { code: "IQ", dialCode: "+964", name: "Iraq", flag: "\u{1F1EE}\u{1F1F6}" },
  { code: "IE", dialCode: "+353", name: "Ireland", flag: "\u{1F1EE}\u{1F1EA}" },
  { code: "IL", dialCode: "+972", name: "Israel", flag: "\u{1F1EE}\u{1F1F1}" },
  { code: "IT", dialCode: "+39", name: "Italy", flag: "\u{1F1EE}\u{1F1F9}" },
  { code: "CI", dialCode: "+225", name: "Ivory Coast", flag: "\u{1F1E8}\u{1F1EE}" },
  { code: "JM", dialCode: "+1", name: "Jamaica", flag: "\u{1F1EF}\u{1F1F2}" },
  { code: "JP", dialCode: "+81", name: "Japan", flag: "\u{1F1EF}\u{1F1F5}" },
  { code: "JO", dialCode: "+962", name: "Jordan", flag: "\u{1F1EF}\u{1F1F4}" },
  { code: "KZ", dialCode: "+7", name: "Kazakhstan", flag: "\u{1F1F0}\u{1F1FF}" },
  { code: "KE", dialCode: "+254", name: "Kenya", flag: "\u{1F1F0}\u{1F1EA}" },
  { code: "KI", dialCode: "+686", name: "Kiribati", flag: "\u{1F1F0}\u{1F1EE}" },
  { code: "KW", dialCode: "+965", name: "Kuwait", flag: "\u{1F1F0}\u{1F1FC}" },
  { code: "KG", dialCode: "+996", name: "Kyrgyzstan", flag: "\u{1F1F0}\u{1F1EC}" },
  { code: "LA", dialCode: "+856", name: "Laos", flag: "\u{1F1F1}\u{1F1E6}" },
  { code: "LV", dialCode: "+371", name: "Latvia", flag: "\u{1F1F1}\u{1F1FB}" },
  { code: "LB", dialCode: "+961", name: "Lebanon", flag: "\u{1F1F1}\u{1F1E7}" },
  { code: "LS", dialCode: "+266", name: "Lesotho", flag: "\u{1F1F1}\u{1F1F8}" },
  { code: "LR", dialCode: "+231", name: "Liberia", flag: "\u{1F1F1}\u{1F1F7}" },
  { code: "LY", dialCode: "+218", name: "Libya", flag: "\u{1F1F1}\u{1F1FE}" },
  { code: "LI", dialCode: "+423", name: "Liechtenstein", flag: "\u{1F1F1}\u{1F1EE}" },
  { code: "LT", dialCode: "+370", name: "Lithuania", flag: "\u{1F1F1}\u{1F1F9}" },
  { code: "LU", dialCode: "+352", name: "Luxembourg", flag: "\u{1F1F1}\u{1F1FA}" },
  { code: "MO", dialCode: "+853", name: "Macau", flag: "\u{1F1F2}\u{1F1F4}" },
  { code: "MG", dialCode: "+261", name: "Madagascar", flag: "\u{1F1F2}\u{1F1EC}" },
  { code: "MW", dialCode: "+265", name: "Malawi", flag: "\u{1F1F2}\u{1F1FC}" },
  { code: "MY", dialCode: "+60", name: "Malaysia", flag: "\u{1F1F2}\u{1F1FE}" },
  { code: "MV", dialCode: "+960", name: "Maldives", flag: "\u{1F1F2}\u{1F1FB}" },
  { code: "ML", dialCode: "+223", name: "Mali", flag: "\u{1F1F2}\u{1F1F1}" },
  { code: "MT", dialCode: "+356", name: "Malta", flag: "\u{1F1F2}\u{1F1F9}" },
  { code: "MH", dialCode: "+692", name: "Marshall Islands", flag: "\u{1F1F2}\u{1F1ED}" },
  { code: "MR", dialCode: "+222", name: "Mauritania", flag: "\u{1F1F2}\u{1F1F7}" },
  { code: "MU", dialCode: "+230", name: "Mauritius", flag: "\u{1F1F2}\u{1F1FA}" },
  { code: "MX", dialCode: "+52", name: "Mexico", flag: "\u{1F1F2}\u{1F1FD}" },
  { code: "FM", dialCode: "+691", name: "Micronesia", flag: "\u{1F1EB}\u{1F1F2}" },
  { code: "MD", dialCode: "+373", name: "Moldova", flag: "\u{1F1F2}\u{1F1E9}" },
  { code: "MC", dialCode: "+377", name: "Monaco", flag: "\u{1F1F2}\u{1F1E8}" },
  { code: "MN", dialCode: "+976", name: "Mongolia", flag: "\u{1F1F2}\u{1F1F3}" },
  { code: "ME", dialCode: "+382", name: "Montenegro", flag: "\u{1F1F2}\u{1F1EA}" },
  { code: "MA", dialCode: "+212", name: "Morocco", flag: "\u{1F1F2}\u{1F1E6}" },
  { code: "MZ", dialCode: "+258", name: "Mozambique", flag: "\u{1F1F2}\u{1F1FF}" },
  { code: "MM", dialCode: "+95", name: "Myanmar", flag: "\u{1F1F2}\u{1F1F2}" },
  { code: "NA", dialCode: "+264", name: "Namibia", flag: "\u{1F1F3}\u{1F1E6}" },
  { code: "NR", dialCode: "+674", name: "Nauru", flag: "\u{1F1F3}\u{1F1F7}" },
  { code: "NP", dialCode: "+977", name: "Nepal", flag: "\u{1F1F3}\u{1F1F5}" },
  { code: "NL", dialCode: "+31", name: "Netherlands", flag: "\u{1F1F3}\u{1F1F1}" },
  { code: "NZ", dialCode: "+64", name: "New Zealand", flag: "\u{1F1F3}\u{1F1FF}" },
  { code: "NI", dialCode: "+505", name: "Nicaragua", flag: "\u{1F1F3}\u{1F1EE}" },
  { code: "NE", dialCode: "+227", name: "Niger", flag: "\u{1F1F3}\u{1F1EA}" },
  { code: "NG", dialCode: "+234", name: "Nigeria", flag: "\u{1F1F3}\u{1F1EC}" },
  { code: "KP", dialCode: "+850", name: "North Korea", flag: "\u{1F1F0}\u{1F1F5}" },
  { code: "MK", dialCode: "+389", name: "North Macedonia", flag: "\u{1F1F2}\u{1F1F0}" },
  { code: "NO", dialCode: "+47", name: "Norway", flag: "\u{1F1F3}\u{1F1F4}" },
  { code: "OM", dialCode: "+968", name: "Oman", flag: "\u{1F1F4}\u{1F1F2}" },
  { code: "PK", dialCode: "+92", name: "Pakistan", flag: "\u{1F1F5}\u{1F1F0}" },
  { code: "PW", dialCode: "+680", name: "Palau", flag: "\u{1F1F5}\u{1F1FC}" },
  { code: "PS", dialCode: "+970", name: "Palestine", flag: "\u{1F1F5}\u{1F1F8}" },
  { code: "PA", dialCode: "+507", name: "Panama", flag: "\u{1F1F5}\u{1F1E6}" },
  { code: "PG", dialCode: "+675", name: "Papua New Guinea", flag: "\u{1F1F5}\u{1F1EC}" },
  { code: "PY", dialCode: "+595", name: "Paraguay", flag: "\u{1F1F5}\u{1F1FE}" },
  { code: "PE", dialCode: "+51", name: "Peru", flag: "\u{1F1F5}\u{1F1EA}" },
  { code: "PH", dialCode: "+63", name: "Philippines", flag: "\u{1F1F5}\u{1F1ED}" },
  { code: "PL", dialCode: "+48", name: "Poland", flag: "\u{1F1F5}\u{1F1F1}" },
  { code: "PT", dialCode: "+351", name: "Portugal", flag: "\u{1F1F5}\u{1F1F9}" },
  { code: "PR", dialCode: "+1", name: "Puerto Rico", flag: "\u{1F1F5}\u{1F1F7}" },
  { code: "QA", dialCode: "+974", name: "Qatar", flag: "\u{1F1F6}\u{1F1E6}" },
  { code: "RO", dialCode: "+40", name: "Romania", flag: "\u{1F1F7}\u{1F1F4}" },
  { code: "RU", dialCode: "+7", name: "Russia", flag: "\u{1F1F7}\u{1F1FA}" },
  { code: "RW", dialCode: "+250", name: "Rwanda", flag: "\u{1F1F7}\u{1F1FC}" },
  { code: "WS", dialCode: "+685", name: "Samoa", flag: "\u{1F1FC}\u{1F1F8}" },
  { code: "SM", dialCode: "+378", name: "San Marino", flag: "\u{1F1F8}\u{1F1F2}" },
  { code: "ST", dialCode: "+239", name: "Sao Tome and Principe", flag: "\u{1F1F8}\u{1F1F9}" },
  { code: "SA", dialCode: "+966", name: "Saudi Arabia", flag: "\u{1F1F8}\u{1F1E6}" },
  { code: "SN", dialCode: "+221", name: "Senegal", flag: "\u{1F1F8}\u{1F1F3}" },
  { code: "RS", dialCode: "+381", name: "Serbia", flag: "\u{1F1F7}\u{1F1F8}" },
  { code: "SC", dialCode: "+248", name: "Seychelles", flag: "\u{1F1F8}\u{1F1E8}" },
  { code: "SL", dialCode: "+232", name: "Sierra Leone", flag: "\u{1F1F8}\u{1F1F1}" },
  { code: "SG", dialCode: "+65", name: "Singapore", flag: "\u{1F1F8}\u{1F1EC}" },
  { code: "SK", dialCode: "+421", name: "Slovakia", flag: "\u{1F1F8}\u{1F1F0}" },
  { code: "SI", dialCode: "+386", name: "Slovenia", flag: "\u{1F1F8}\u{1F1EE}" },
  { code: "SB", dialCode: "+677", name: "Solomon Islands", flag: "\u{1F1F8}\u{1F1E7}" },
  { code: "SO", dialCode: "+252", name: "Somalia", flag: "\u{1F1F8}\u{1F1F4}" },
  { code: "ZA", dialCode: "+27", name: "South Africa", flag: "\u{1F1FF}\u{1F1E6}" },
  { code: "KR", dialCode: "+82", name: "South Korea", flag: "\u{1F1F0}\u{1F1F7}" },
  { code: "SS", dialCode: "+211", name: "South Sudan", flag: "\u{1F1F8}\u{1F1F8}" },
  { code: "ES", dialCode: "+34", name: "Spain", flag: "\u{1F1EA}\u{1F1F8}" },
  { code: "LK", dialCode: "+94", name: "Sri Lanka", flag: "\u{1F1F1}\u{1F1F0}" },
  { code: "SD", dialCode: "+249", name: "Sudan", flag: "\u{1F1F8}\u{1F1E9}" },
  { code: "SR", dialCode: "+597", name: "Suriname", flag: "\u{1F1F8}\u{1F1F7}" },
  { code: "SE", dialCode: "+46", name: "Sweden", flag: "\u{1F1F8}\u{1F1EA}" },
  { code: "CH", dialCode: "+41", name: "Switzerland", flag: "\u{1F1E8}\u{1F1ED}" },
  { code: "SY", dialCode: "+963", name: "Syria", flag: "\u{1F1F8}\u{1F1FE}" },
  { code: "TW", dialCode: "+886", name: "Taiwan", flag: "\u{1F1F9}\u{1F1FC}" },
  { code: "TJ", dialCode: "+992", name: "Tajikistan", flag: "\u{1F1F9}\u{1F1EF}" },
  { code: "TZ", dialCode: "+255", name: "Tanzania", flag: "\u{1F1F9}\u{1F1FF}" },
  { code: "TH", dialCode: "+66", name: "Thailand", flag: "\u{1F1F9}\u{1F1ED}" },
  { code: "TL", dialCode: "+670", name: "Timor-Leste", flag: "\u{1F1F9}\u{1F1F1}" },
  { code: "TG", dialCode: "+228", name: "Togo", flag: "\u{1F1F9}\u{1F1EC}" },
  { code: "TO", dialCode: "+676", name: "Tonga", flag: "\u{1F1F9}\u{1F1F4}" },
  { code: "TT", dialCode: "+1", name: "Trinidad and Tobago", flag: "\u{1F1F9}\u{1F1F9}" },
  { code: "TN", dialCode: "+216", name: "Tunisia", flag: "\u{1F1F9}\u{1F1F3}" },
  { code: "TR", dialCode: "+90", name: "Turkey", flag: "\u{1F1F9}\u{1F1F7}" },
  { code: "TM", dialCode: "+993", name: "Turkmenistan", flag: "\u{1F1F9}\u{1F1F2}" },
  { code: "TV", dialCode: "+688", name: "Tuvalu", flag: "\u{1F1F9}\u{1F1FB}" },
  { code: "UG", dialCode: "+256", name: "Uganda", flag: "\u{1F1FA}\u{1F1EC}" },
  { code: "UA", dialCode: "+380", name: "Ukraine", flag: "\u{1F1FA}\u{1F1E6}" },
  { code: "AE", dialCode: "+971", name: "United Arab Emirates", flag: "\u{1F1E6}\u{1F1EA}" },
  { code: "UY", dialCode: "+598", name: "Uruguay", flag: "\u{1F1FA}\u{1F1FE}" },
  { code: "UZ", dialCode: "+998", name: "Uzbekistan", flag: "\u{1F1FA}\u{1F1FF}" },
  { code: "VU", dialCode: "+678", name: "Vanuatu", flag: "\u{1F1FB}\u{1F1FA}" },
  { code: "VA", dialCode: "+379", name: "Vatican City", flag: "\u{1F1FB}\u{1F1E6}" },
  { code: "VE", dialCode: "+58", name: "Venezuela", flag: "\u{1F1FB}\u{1F1EA}" },
  { code: "VN", dialCode: "+84", name: "Vietnam", flag: "\u{1F1FB}\u{1F1F3}" },
  { code: "YE", dialCode: "+967", name: "Yemen", flag: "\u{1F1FE}\u{1F1EA}" },
  { code: "ZM", dialCode: "+260", name: "Zambia", flag: "\u{1F1FF}\u{1F1F2}" },
  { code: "ZW", dialCode: "+263", name: "Zimbabwe", flag: "\u{1F1FF}\u{1F1FC}" },
];

// Default country -- first priority country
export const DEFAULT_COUNTRY = COUNTRY_CODES[0];

/**
 * Parse E.164 formatted phone number into country code and national number.
 *
 * @example
 * parseE164("+11234567890") → { countryCode: "+1", nationalNumber: "1234567890" }
 */
export function parseE164(value: string): {
  countryCode: string;
  nationalNumber: string;
} {
  if (!value || !value.startsWith("+")) {
    return { countryCode: DEFAULT_COUNTRY.dialCode, nationalNumber: "" };
  }

  // Find matching country code (longest match first to avoid "+1" matching "+1xxx" countries)
  const sortedCountries = [...COUNTRY_CODES].sort(
    (a, b) => b.dialCode.length - a.dialCode.length,
  );

  for (const country of sortedCountries) {
    if (value.startsWith(country.dialCode)) {
      return {
        countryCode: country.dialCode,
        nationalNumber: value.slice(country.dialCode.length),
      };
    }
  }

  return {
    countryCode: DEFAULT_COUNTRY.dialCode,
    nationalNumber: value.slice(1),
  };
}

/**
 * Format to E.164 format.
 *
 * @example
 * formatToE164("+1", "1234567890") → "+11234567890"
 */
export function formatToE164(countryCode: string, nationalNumber: string): string {
  const cleanNumber = nationalNumber.replace(/\D/g, "");
  if (!cleanNumber) return "";
  return `${countryCode}${cleanNumber}`;
}

/**
 * Check if string contains only digits.
 */
export function isDigitsOnly(value: string): boolean {
  return /^\d*$/.test(value);
}

/**
 * Validate phone number (4-15 digits as per ITU-T E.164).
 */
export function isValidPhoneNumber(value: string): boolean {
  if (!value) return false;

  if (value.startsWith("+")) {
    const { nationalNumber } = parseE164(value);
    const digits = nationalNumber.replace(/\D/g, "");
    return digits.length >= 4 && digits.length <= 15;
  }

  const digits = value.replace(/\D/g, "");
  return digits.length >= 4 && digits.length <= 15;
}

/**
 * Format a phone number for display.
 *
 * @example
 * formatPhoneNumber("+11234567890") → "+1 123 456 7890"
 */
export function formatPhoneNumber(phone: string): string {
  if (!phone) return "";
  const clean = phone.replace(/[^\d+]/g, "");
  const { countryCode, nationalNumber } = parseE164(clean);

  if (!nationalNumber) return countryCode;

  // Generic grouping: groups of 3
  const groups: string[] = [];
  for (let i = 0; i < nationalNumber.length; i += 3) {
    groups.push(nationalNumber.slice(i, i + 3));
  }

  return `${countryCode} ${groups.join(" ")}`;
}

/**
 * Get priority countries (shown at top of selection list).
 */
export function getPriorityCountries(): CountryCode[] {
  return COUNTRY_CODES.filter((c) => c.priority);
}

/**
 * Get non-priority countries sorted alphabetically.
 */
export function getNonPriorityCountries(): CountryCode[] {
  return COUNTRY_CODES.filter((c) => !c.priority).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

/**
 * Search countries by name, dial code, or ISO code.
 */
export function searchCountries(query: string): CountryCode[] {
  const lowerQuery = query.toLowerCase().trim();
  if (!lowerQuery) return COUNTRY_CODES;

  return COUNTRY_CODES.filter(
    (country) =>
      country.name.toLowerCase().includes(lowerQuery) ||
      country.dialCode.includes(lowerQuery) ||
      country.code.toLowerCase().includes(lowerQuery),
  );
}
