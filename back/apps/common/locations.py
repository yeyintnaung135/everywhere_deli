"""Known Myanmar city and township names used by customer/receiver addresses."""

from __future__ import annotations

DEFAULT_LOCATION = "Yangon"

MYANMAR_CITIES = (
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
)

TOWNSHIPS_BY_CITY = {
    "Yangon": (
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
    ),
    "Mandalay": (
        "Mandalay",
        "Aungmyethazan",
        "Chanayethazan",
        "Chanmyathazi",
        "Mahaaungmye",
        "Pyigyidagun",
        "Amarapura",
        "Patheingyi",
    ),
    "Naypyidaw": (
        "Naypyidaw",
        "Zabuthiri",
        "Ottarathiri",
        "Pobbathiri",
        "Dekkhinathiri",
        "Zeyarthiri",
        "Pyinmana",
        "Lewe",
        "Tatkon",
    ),
    "Bago": ("Bago", "Thanatpin", "Kawa", "Waw", "Nyaunglebin", "Daik-U"),
    "Mawlamyine": ("Mawlamyine", "Mudon", "Thanbyuzayat", "Chaungzon"),
    "Pathein": ("Pathein", "Kangyidaunt", "Ngathaingchaung", "Kyaunggon"),
    "Monywa": ("Monywa", "Budalin", "Ayadaw", "Chaung-U"),
    "Meiktila": ("Meiktila", "Mahlaing", "Wundwin", "Thazi"),
    "Myitkyina": ("Myitkyina", "Waingmaw", "Tanai", "Hopin"),
    "Taunggyi": ("Taunggyi", "Ayetharyar", "Hopong", "Nyaungshwe"),
    "Dawei": ("Dawei", "Launglon", "Thayetchaung", "Yebyu"),
    "Magway": ("Magway", "Yenangyaung", "Chauk", "Minbu"),
    "Sittwe": ("Sittwe", "Ponnagyun", "Pauktaw", "Rathedaung"),
    "Pyay": ("Pyay", "Paukkhaung", "Padaung", "Paungde"),
    "Myaungmya": ("Myaungmya", "Einme", "Wakema"),
    "Hinthada": ("Hinthada", "Zalun", "Lemyethna", "Kyangin"),
    "Pakokku": ("Pakokku", "Yesagyo", "Pauk", "Seikphyu"),
    "Taungoo": ("Taungoo", "Oktwin", "Htantabin", "Yedashe"),
    "Thaton": ("Thaton", "Paung", "Bilin", "Kyaikto"),
    "Lashio": ("Lashio", "Hseni", "Theinni", "Tangyan"),
}

INVALID_CITY = "Select a valid city."
INVALID_TOWNSHIP = "Select a valid township for the selected city."


def _canonical(value: str, choices) -> str | None:
    needle = value.strip().lower()
    for choice in choices:
        if choice.lower() == needle:
            return choice
    return None


def canonicalize_city(value: str) -> str | None:
    return _canonical(value, MYANMAR_CITIES)


def townships_for_city(city: str) -> tuple[str, ...]:
    canonical_city = canonicalize_city(city) or city.strip()
    return TOWNSHIPS_BY_CITY.get(canonical_city, (canonical_city,) if canonical_city else ())


def canonicalize_township(city: str, township: str) -> str | None:
    return _canonical(township, townships_for_city(city))
