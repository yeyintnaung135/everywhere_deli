import { bilingualText } from "@/lib/bilingual";
import { DEFAULT_LOCATION } from "@/lib/types";

export const MYANMAR_CITIES = [
  "Yangon",
  "Mandalay",
  "Naypyidaw",
  "Bago",
  "Mawlamyine",
  "Pathein",
  "Monywa",
  "Meiktila",
  "Myitkyina",
  "Taunggyi",
  "Dawei",
  "Magway",
  "Sittwe",
  "Pyay",
  "Myaungmya",
  "Hinthada",
  "Pakokku",
  "Taungoo",
  "Thaton",
  "Lashio",
] as const;

const YANGON_TOWNSHIPS = [
  "Yangon",
  "Ahlone",
  "Bahan",
  "Botahtaung",
  "Dagon",
  "Dala",
  "Dawbon",
  "East Dagon",
  "Hlaing",
  "Hlaingthaya",
  "Hlegu",
  "Hmawbi",
  "Htantabin",
  "Insein",
  "Kamayut",
  "Kawhmu",
  "Kayan",
  "Kyauktada",
  "Kyauktan",
  "Kyeemyindaing",
  "Lanmadaw",
  "Latha",
  "Mayangone",
  "Mingaladon",
  "Mingalartaungnyunt",
  "North Dagon",
  "North Okkalapa",
  "Pabedan",
  "Pazundaung",
  "Sanchaung",
  "Seikgyikanaungto",
  "Shwepyitha",
  "South Dagon",
  "South Okkalapa",
  "Tamwe",
  "Thaketa",
  "Thanlyin",
  "Thingangyun",
  "Thongwa",
  "Twante",
  "Yankin",
] as const;

const TOWNSHIPS_BY_CITY: Record<string, readonly string[]> = {
  Yangon: YANGON_TOWNSHIPS,
  Mandalay: [
    "Mandalay",
    "Aungmyethazan",
    "Chanayethazan",
    "Chanmyathazi",
    "Mahaaungmye",
    "Pyigyidagun",
    "Amarapura",
    "Patheingyi",
  ],
  Naypyidaw: [
    "Naypyidaw",
    "Zabuthiri",
    "Ottarathiri",
    "Pobbathiri",
    "Dekkhinathiri",
    "Zeyarthiri",
    "Pyinmana",
    "Lewe",
    "Tatkon",
  ],
  Bago: ["Bago", "Thanatpin", "Kawa", "Waw", "Nyaunglebin", "Daik-U"],
  Mawlamyine: ["Mawlamyine", "Mudon", "Thanbyuzayat", "Chaungzon"],
  Pathein: ["Pathein", "Kangyidaunt", "Ngathaingchaung", "Kyaunggon"],
  Monywa: ["Monywa", "Budalin", "Ayadaw", "Chaung-U"],
  Meiktila: ["Meiktila", "Mahlaing", "Wundwin", "Thazi"],
  Myitkyina: ["Myitkyina", "Waingmaw", "Tanai", "Hopin"],
  Taunggyi: ["Taunggyi", "Ayetharyar", "Hopong", "Nyaungshwe"],
  Dawei: ["Dawei", "Launglon", "Thayetchaung", "Yebyu"],
  Magway: ["Magway", "Yenangyaung", "Chauk", "Minbu"],
  Sittwe: ["Sittwe", "Ponnagyun", "Pauktaw", "Rathedaung"],
  Pyay: ["Pyay", "Paukkhaung", "Padaung", "Paungde"],
  Myaungmya: ["Myaungmya", "Einme", "Wakema"],
  Hinthada: ["Hinthada", "Zalun", "Lemyethna", "Kyangin"],
  Pakokku: ["Pakokku", "Yesagyo", "Pauk", "Seikphyu"],
  Taungoo: ["Taungoo", "Oktwin", "Htantabin", "Yedashe"],
  Thaton: ["Thaton", "Paung", "Bilin", "Kyaikto"],
  Lashio: ["Lashio", "Hseni", "Theinni", "Tangyan"],
};

const LOCATION_MY: Record<string, string> = {
  Yangon: "ရန်ကုန်",
  Mandalay: "မန္တလေး",
  Naypyidaw: "နေပြည်တော်",
  Bago: "ပဲခူး",
  Mawlamyine: "မော်လမြိုင်",
  Pathein: "ပုသိမ်",
  Monywa: "မုံရွာ",
  Meiktila: "မိတ္ထီလာ",
  Myitkyina: "မြစ်ကြီးနား",
  Taunggyi: "တောင်ကြီး",
  Dawei: "ထားဝယ်",
  Magway: "မကွေး",
  Sittwe: "စစ်တွေ",
  Pyay: "ပြည်",
  Myaungmya: "မြောင်းမြ",
  Hinthada: "ဟင်္သာတ",
  Pakokku: "ပခုက္ကူ",
  Taungoo: "တောင်ငူ",
  Thaton: "သထုံ",
  Lashio: "လားရှိုး",
  Ahlone: "အလုံ",
  Bahan: "ဗဟန်း",
  Botahtaung: "ဗိုလ်တထောင်",
  Dagon: "ဒဂုံ",
  Dala: "ဒလ",
  Dawbon: "ဒေါပုံ",
  "East Dagon": "ဒဂုံမြို့သစ်အရှေ့ပိုင်း",
  Hlaing: "လှိုင်",
  Hlaingthaya: "လှိုင်သာယာ",
  Hlegu: "လှည်းကူး",
  Hmawbi: "မှော်ဘီ",
  Htantabin: "ထန်းတပင်",
  Insein: "အင်းစိန်",
  Kamayut: "ကမာရွတ်",
  Kawhmu: "ကော့မှူး",
  Kayan: "ခရမ်း",
  Kyauktada: "ကျောက်တံတား",
  Kyauktan: "ကျောက်တန်း",
  Kyeemyindaing: "ကြည့်မြင်တိုင်",
  Lanmadaw: "လမ်းမတော်",
  Latha: "လသာ",
  Mayangone: "မရမ်းကုန်း",
  Mingaladon: "မင်္ဂလာဒုံ",
  Mingalartaungnyunt: "မင်္ဂလာတောင်ညွန့်",
  "North Dagon": "ဒဂုံမြို့သစ်မြောက်ပိုင်း",
  "North Okkalapa": "မြောက်ဥက္ကလာပ",
  Pabedan: "ပန်းဘဲတန်း",
  Pazundaung: "ပုဇွန်တောင်",
  Sanchaung: "စမ်းချောင်း",
  Seikgyikanaungto: "ဆိပ်ကြီးခနောင်တို",
  Shwepyitha: "ရွှေပြည်သာ",
  "South Dagon": "ဒဂုံမြို့သစ်တောင်ပိုင်း",
  "South Okkalapa": "တောင်ဥက္ကလာပ",
  Tamwe: "တာမွေ",
  Thaketa: "သာကေတ",
  Thanlyin: "သန်လျင်",
  Thingangyun: "သင်္ဃန်းကျွန်း",
  Thongwa: "သုံးခွ",
  Twante: "တွံတေး",
  Yankin: "ရန်ကင်း",
  Aungmyethazan: "အောင်မြေသာဇံ",
  Chanayethazan: "ချမ်းအေးသာဇံ",
  Chanmyathazi: "ချမ်းမြသာစည်",
  Mahaaungmye: "မဟာအောင်မြေ",
  Pyigyidagun: "ပြည်ကြီးတံခွန်",
  Amarapura: "အမရပူရ",
  Patheingyi: "ပုသိမ်ကြီး",
  Zabuthiri: "ဇမ္ဗူသီရိ",
  Ottarathiri: "ဥတ္တရသီရိ",
  Pobbathiri: "ပုဗ္ဗသီရိ",
  Dekkhinathiri: "ဒက္ခိဏသီရိ",
  Zeyarthiri: "ဇေယျာသီရိ",
  Pyinmana: "ပျဉ်းမနား",
  Lewe: "လယ်ဝေး",
  Tatkon: "တပ်ကုန်း",
  Thanatpin: "သနပ်ပင်",
  Kawa: "ကဝ",
  Waw: "ဝေါ",
  Nyaunglebin: "ညောင်လေးပင်",
  "Daik-U": "ဒိုက်ဦး",
  Mudon: "မုဒုံ",
  Thanbyuzayat: "သံဖြူဇရပ်",
  Chaungzon: "ချောင်းဆုံ",
  Kangyidaunt: "ကန်ကြီးတောင်",
  Ngathaingchaung: "ငါးသိုင်းချောင်း",
  Kyaunggon: "ကျောင်းကုန်း",
  Budalin: "ဘုတလင်",
  Ayadaw: "အရာတော်",
  "Chaung-U": "ချောင်းဦး",
  Mahlaing: "မလှိုင်",
  Wundwin: "ဝမ်းတွင်း",
  Thazi: "သာစည်",
  Waingmaw: "ဝိုင်းမော်",
  Tanai: "တနိုင်း",
  Hopin: "ဟိုပင်",
  Ayetharyar: "အေးသာယာ",
  Hopong: "ဟိုပုံး",
  Nyaungshwe: "ညောင်ရွှေ",
  Launglon: "လောင်းလုံး",
  Thayetchaung: "သရက်ချောင်း",
  Yebyu: "ရေဖြူ",
  Yenangyaung: "ရေနံချောင်း",
  Chauk: "ချောက်",
  Minbu: "မင်းဘူး",
  Ponnagyun: "ပုဏ္ဏားကျွန်း",
  Pauktaw: "ပေါက်တော",
  Rathedaung: "ရသေ့တောင်",
  Paukkhaung: "ပေါက်ခေါင်း",
  Padaung: "ပန်းတောင်း",
  Paungde: "ပေါင်းတည်",
  Einme: "အိမ်မဲ",
  Wakema: "ဝါးခယ်မ",
  Zalun: "ဇလွန်",
  Lemyethna: "လေးမျက်နှာ",
  Kyangin: "ကြံခင်း",
  Yesagyo: "ရေစကြို",
  Pauk: "ပေါက်",
  Seikphyu: "ဆိပ်ဖြူ",
  Oktwin: "အုတ်တွင်း",
  Yedashe: "ရေတာရှည်",
  Paung: "ပေါင်",
  Bilin: "ဘီးလင်း",
  Kyaikto: "ကျိုက်ထို",
  Hseni: "သိန္နီ",
  Theinni: "သိန္နီ",
  Tangyan: "တန့်ယန်း",
};

function uniquePreserve(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function cityOptions(currentValue?: string): string[] {
  return uniquePreserve([
    DEFAULT_LOCATION,
    ...MYANMAR_CITIES,
    currentValue ?? "",
  ]);
}

export function townshipsForCity(city: string, currentValue?: string): string[] {
  const normalizedCity = city.trim() || DEFAULT_LOCATION;
  const mapped = TOWNSHIPS_BY_CITY[normalizedCity] ?? [normalizedCity];
  return uniquePreserve([...mapped, currentValue ?? ""]);
}

export function defaultTownshipForCity(city: string): string {
  const normalizedCity = city.trim() || DEFAULT_LOCATION;
  if (normalizedCity === DEFAULT_LOCATION) {
    return DEFAULT_LOCATION;
  }
  const options = townshipsForCity(normalizedCity);
  return options[0] ?? DEFAULT_LOCATION;
}

export function displayLocationName(
  name: string,
  language: "en" | "my",
): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed === "—" || language !== "my") {
    return trimmed || name;
  }

  const myanmar = LOCATION_MY[trimmed];
  return myanmar ? bilingualText(myanmar, trimmed) : trimmed;
}
