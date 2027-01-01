export const DEFAULT_LOCATION = 'Yangon';

export const MYANMAR_CITIES = [
  'Yangon',
  'Mandalay',
  'Naypyidaw',
  'Bago',
  'Mawlamyine',
  'Pathein',
  'Monywa',
  'Meiktila',
  'Myitkyina',
  'Taunggyi',
  'Dawei',
  'Magway',
  'Sittwe',
  'Pyay',
  'Myaungmya',
  'Hinthada',
  'Pakokku',
  'Taungoo',
  'Thaton',
  'Lashio',
] as const;

export const TOWNSHIPS_BY_CITY: Record<string, readonly string[]> = {
  Yangon: [
    'Yangon',
    'Ahlone',
    'Bahan',
    'Botahtaung',
    'Dagon',
    'Dala',
    'Dawbon',
    'East Dagon',
    'Hlaing',
    'Hlaingthaya',
    'Hlegu',
    'Hmawbi',
    'Htantabin',
    'Insein',
    'Kamayut',
    'Kawhmu',
    'Kayan',
    'Kyauktada',
    'Kyauktan',
    'Kyeemyindaing',
    'Lanmadaw',
    'Latha',
    'Mayangone',
    'Mingaladon',
    'Mingalartaungnyunt',
    'North Dagon',
    'North Okkalapa',
    'Pabedan',
    'Pazundaung',
    'Sanchaung',
    'Seikgyikanaungto',
    'Shwepyitha',
    'South Dagon',
    'South Okkalapa',
    'Tamwe',
    'Thaketa',
    'Thanlyin',
    'Thingangyun',
    'Thongwa',
    'Twante',
    'Yankin',
  ],
  Mandalay: [
    'Mandalay',
    'Aungmyethazan',
    'Chanayethazan',
    'Chanmyathazi',
    'Mahaaungmye',
    'Pyigyidagun',
    'Amarapura',
    'Patheingyi',
  ],
  Naypyidaw: [
    'Naypyidaw',
    'Zabuthiri',
    'Ottarathiri',
    'Pobbathiri',
    'Dekkhinathiri',
    'Zeyarthiri',
    'Pyinmana',
    'Lewe',
    'Tatkon',
  ],
  Bago: ['Bago', 'Thanatpin', 'Kawa', 'Waw', 'Nyaunglebin', 'Daik-U'],
  Mawlamyine: ['Mawlamyine', 'Mudon', 'Thanbyuzayat', 'Chaungzon'],
  Pathein: ['Pathein', 'Kangyidaunt', 'Ngathaingchaung', 'Kyaunggon'],
  Monywa: ['Monywa', 'Budalin', 'Ayadaw', 'Chaung-U'],
  Meiktila: ['Meiktila', 'Mahlaing', 'Wundwin', 'Thazi'],
  Myitkyina: ['Myitkyina', 'Waingmaw', 'Tanai', 'Hopin'],
  Taunggyi: ['Taunggyi', 'Ayetharyar', 'Hopong', 'Nyaungshwe'],
  Dawei: ['Dawei', 'Launglon', 'Thayetchaung', 'Yebyu'],
  Magway: ['Magway', 'Yenangyaung', 'Chauk', 'Minbu'],
  Sittwe: ['Sittwe', 'Ponnagyun', 'Pauktaw', 'Rathedaung'],
  Pyay: ['Pyay', 'Paukkhaung', 'Padaung', 'Paungde'],
  Myaungmya: ['Myaungmya', 'Einme', 'Wakema'],
  Hinthada: ['Hinthada', 'Zalun', 'Lemyethna', 'Kyangin'],
  Pakokku: ['Pakokku', 'Yesagyo', 'Pauk', 'Seikphyu'],
  Taungoo: ['Taungoo', 'Oktwin', 'Htantabin', 'Yedashe'],
  Thaton: ['Thaton', 'Paung', 'Bilin', 'Kyaikto'],
  Lashio: ['Lashio', 'Hseni', 'Theinni', 'Tangyan'],
};

export const INVALID_CITY = 'Select a valid city.';
export const INVALID_TOWNSHIP =
  'Select a valid township for the selected city.';

function canonical(value: string, choices: readonly string[]): string | null {
  const needle = value.trim().toLowerCase();
  for (const choice of choices) {
    if (choice.toLowerCase() === needle) {
      return choice;
    }
  }
  return null;
}

export function canonicalizeCity(value: string): string | null {
  return canonical(value, MYANMAR_CITIES);
}

export function townshipsForCity(city: string): readonly string[] {
  const canonicalCity = canonicalizeCity(city) || city.trim();
  return (
    TOWNSHIPS_BY_CITY[canonicalCity] ??
    (canonicalCity ? [canonicalCity] : [])
  );
}

export function canonicalizeTownship(
  city: string,
  township: string,
): string | null {
  return canonical(township, townshipsForCity(city));
}

export function defaultLocation(value: string | null | undefined): string {
  const text = (value ?? '').trim();
  return text || DEFAULT_LOCATION;
}
