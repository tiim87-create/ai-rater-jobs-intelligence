"""Stable geographic grouping of ISO alpha-2 codes for ARGI."""
GROUPS = {
    "North America": "US CA BM GL PM",
    "Latin America & Caribbean": "MX BZ CR SV GT HN NI PA AG AI AW BS BB BQ VG KY CU CW DM DO GD GP HT JM MQ MS PR BL KN LC MF VC SX TT TC VI AR BO BR CL CO EC FK GF GY PY PE SR UY VE",
    "Europe": "AL AD AT BY BE BA BG HR CZ DK EE FO FI FR DE GI GR GG HU IS IE IM IT JE LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SJ SE CH UA GB VA AX",
    "South Asia": "AF BD BT IN MV NP PK LK",
    "Southeast Asia": "BN KH ID LA MY MM PH SG TH TL VN",
    "East Asia": "CN HK MO JP KP KR MN TW",
    "Central Asia": "KZ KG TJ TM UZ",
    "Middle East & North Africa": "DZ EG LY MA SD TN EH BH IR IQ IL JO KW LB OM PS QA SA SY TR AE YE AM AZ GE CY",
    "Sub-Saharan Africa": "AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ GQ ER SZ ET GA GM GH GN GW KE LS LR MG MW ML MR MU YT MZ NA NE NG RE RW ST SN SC SL SO ZA SS TZ TG UG ZM ZW SH",
    "Oceania": "AU NZ AS CK FJ PF GU KI MH FM NR NC NU NF MP PW PG PN WS SB TK TO TV VU WF UM",
    "Other territories": "AQ BV HM IO TF GS"
}
REGION = {code: name for name, codes in GROUPS.items() for code in codes.split()}
def region(code):
    return REGION.get(code, "Unclassified country code")
