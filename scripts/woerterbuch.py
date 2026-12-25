#!/usr/bin/env python3
"""Baut wiktionary.txt: Fremdwörter mit ihren Erklärungen aus dem deutschen Wiktionary.

Quelle ist der aufbereitete Auszug von kaikki.org (Wiktextract). Die Daten werden nur gelesen
und als reiner Text gespeichert, nie ausgeführt. Inhalt: CC BY-SA 4.0, siehe LIZENZ-WIKTIONARY.md.
Aufruf: python3 scripts/woerterbuch.py [lokale .jsonl.gz statt Download]
"""
import collections, gzip, json, os, re, sys, unicodedata, urllib.request

URL = "https://kaikki.org/dewiktionary/raw-wiktextract-data.jsonl.gz"
ZIEL = "wiktionary.txt"
MINDESTENS = int(os.environ.get("MINDESTENS", 3000))  # weniger Treffer: Format hat sich geändert, alte Datei behalten
BEKANNT = 2.7  # ab dieser Häufigkeit (Zipf-Skala) kein Zufallsvorschlag mehr

SPRACHEN = (r"latein|griechisch|französisch|italienisch|spanisch|portugiesisch|katalanisch|provenzalisch|okzitanisch|arabisch|hebräisch|"
            r"aramäisch|persisch|türkisch|russisch|polnisch|tschechisch|ungarisch|japanisch|chinesisch|sanskrit|hindi|tamil|malaiisch|jiddisch|"
            r"rätoromanisch|tupi|nahuatl|quechua|swahili")
FREMD = re.compile(SPRACHEN, re.I)
ENTLEHNT = re.compile(r"^Entlehnung aus de[mr] .*(" + SPRACHEN + ")", re.I)
HEIMISCH = re.compile(r"althochdeutsch|mittelhochdeutsch|germanisch|kompositum|zusammensetzung|zusammengesetzt aus|ableitung|abgeleitet|derivation|"
                      r"substantivierung|konversion|kurzwort|kofferwort|movierung|\b(ahd|mhd)\b", re.I)
# Erklärungen, die nur verweisen oder die im Spiel nichts taugen
VERWEIS = re.compile(r"^(siehe|vergleiche|vgl|kurz(form|wort)? (für|von)|abkürzung|synonym|alternative|veraltete schreib|nebenform|variante|schreibvariante|"
                     r"schreibweise|andere |plural |partizip|(der|die|das) \S+ betreffend$|weibliche[rs]? |einwohner|bewohner|staatsangehör|männlicher vorname|"
                     r"weiblicher vorname|familienname|keine bedeutung|ohne bedeutung)", re.I)
UNPASSEND = re.compile(r"vulg|derb|rass|diskrimin|beleidig|schimpf|jugendspr", re.I)
THEMA = {
    "m": "medicine anatomy", "n": "biology zoology botany astronomy geology meteorology chemistry ecology ornithology taxonomy systematics alchemy agriculture",
    "g": "history religion Christianity mythology military weaponry", "k": "arts architecture construction",
    "s": "linguistics grammar morphology philosophy literature", "r": "law civil-Law economics business government politics payment-method real-estate",
    "a": "food clothing textiles footwear viticulture card-games sports football", "c": "psychology emotion"}
THEMA = {t: k for k, v in THEMA.items() for t in v.split()}
THEMA2 = [("m", r"medizin|pharma|zahn|heilk|physiolog|chirurg"), ("n", r"physik|geogra|mineral|botan|zool|kosmolog|natur|gärtn|paläonto"),
          ("g", r"histor|kirche|katholi|orthodox|islam|judentum|hindu|buddhis|antike|archäolog|theolog|adel|mittelalter"),
          ("k", r"musik|theater|malerei|tanz|ballett|bildhauer|film|fotogra|kunst"), ("s", r"rhetor|sprachwiss|poet|verslehre|logik|druck|buch"),
          ("r", r"jur|kaufm|handel|bank|börse|finanz|versicher|diplom|verwaltung"), ("a", r"kochk|küche|mode|gastro|kulinar|textil|handwerk|speise|getränk")]
THEMA2 = [(k, re.compile(r, re.I)) for k, r in THEMA2]

# Fehlt die Themenangabe, entscheiden Stichwörter in der Erklärung (grob, nur für den Filter in der App)
THEMA3 = [("m", r"krank|entzündung|körperteil|organismus|blutgef|gewebe\b.*(haut|organ)|\bhaut\b|arznei|heilmittel|medikament|patient|ärzt|\barzt|knochen|muskel|nerven|operation|therapie|\bdarm|\bmagen|\bzahn|\bzähne"),
          ("k", r"musik|gesang|\blied\b|tanz|theater|bühne|gemälde|malerei|\bmaler|skulptur|bildhauer|säule|baukunst|architekt|instrument, das|melodie|tonart|konzert|\boper\b|kunststil|kunstwerk"),
          ("a", r"speise|getränk|gebäck|kuchen|\bsoße|suppe|\bwein\b|likör|käse|gewürz|\bgericht (aus|der|mit)|kleidungsst|\bkleid|mantel|jacke|\bhose|\brock\b|\bhut\b|kopfbedeckung|schuh|stoff aus|gewebe aus|baumwoll|seide|möbel|sessel|\bsofa|frisur|parfüm|kartenspiel|kutsche|zimmer"),
          ("n", r"pflanze|\btier|vogel|vögel|\bfisch|insekt|säugetier|gattung|gestein|mineral|chemisch|element|\bstern|planet|meer|gewässer|\bwind|klima|vulkan|physikal|molekül|lebewesen|\bbaum\b|bäume|\bfrucht|boden|energie|elektr"),
          ("g", r"priester|\bgott|göttin|kirch|christ|relig|\bpapst|mönch|kloster|römisch|antik|mittelalter|\bkönig|kaiser|\bfürst|\badel|adlig|herrscher|ritter|soldat|militär|\bkrieg|waffe|truppe|islam|jüdisch|histor|jahrhundert"),
          ("r", r"\bgeld|münze|währung|gericht|gesetz|vertrag|\brecht|jurist|\bbank|zahlung|handel|kaufm|\bware|unternehmen|\bstaat|politi|regierung|behörde|steuer|schuldner|gläubiger|partei|parlament|diplomat"),
          ("s", r"\bwort|wörter|\bsatz|\bsprach|\btext|gedicht|dichtung|vers\b|buchstabe|schrift|\brede|literar|philosoph|logisch|theorie|lehre von|begriff|erkenntnis|denken|aussage|behaupt"),
          ("c", r"gefühl|charakter|\bangst|stimmung|haltung|eigenschaft|verhalten|\bperson, die|jemand, der|\bmensch|leidenschaft|\blaune|überheblich|\bmutig|schüchtern|empfind|neigung|frech|höflich|begeister")]
THEMA3 = [(k, re.compile(r, re.I)) for k, r in THEMA3]
# Nichts für eine gesellige Runde: Sexuelles, Beleidigendes
RAUS = re.compile(r"fellat|geschlechtsverkehr|geschlechtsakt|masturb|ejakul|orgasm|sexualpartner|sexualverkehr|sexpraktik|sexspielzeug|sexuellen? (handlung|anregung|erregung)|"
                  r"sexuelles lust|pornogr|prostituiert|bdsm|\bpenis|klitoris|vulva|samenerguss|beischlaf|vergewalt|dunkelhäut", re.I)
RAUS_WORT = {"Defloration", "Prostitution", "Sex", "pervers", "Pädophilie", "Päderast", "Päderastie", "Kinäde", "Skrotum", "Spermarche", "Kohabitation", "Viraginität", "Neger", "Kaffer",
             "Eskimo", "Marane", "Kretin", "Idiot", "imbezil", "debil", "Hymen", "Glans"}
# Vorsätze wie „Medizin:“ oder „veraltet:“ schreibt am Handy niemand, sie würden die Lösung verraten
VORSATZ = re.compile(r"^(allgemein|medizin|mathematik|linguistik|sprachwissenschaft|grammatik|fachsprachlich|regional|landschaftlich|militär|seefahrt|katholische kirche|veralte(t|nd)|"
                     r"technik|verkehr|biologie|genetik|literaturwissenschaft|bildungssprachlich|gehoben|sport|geschichte|historisch|physik|chemie|anatomie|physiologie|religion|musik|"
                     r"ohne (artikel|plural)|antikes theater|rhetorik|kindersprache|familiensprache|(in)?transitiv|reflexiv|unpersönlich|schweizerisch|(ost)?österreichisch|süddeutsch|"
                     r"norddeutsch|zoologie|botanik|umgangssprachlich|salopp|astronomie|philosophie|psychologie|soziologie|recht|informatik|geologie|geografie|scherzhaft|"
                     r"(leicht )?abwertend|meist(ens)? |plural|besonders|speziell|im engeren sinne|im weiteren sinne|wirtschaft|politik|architektur|kunst|buchdruck|jura|schimpfwort)[^:()]{0,70}: ", re.I)
LUECKE = re.compile(r"\b(von|mit|wie|aus|für|der|die|das|des|dem|den|ein|eine|einer|zum|zur|als|und|oder|bzw|im|am)$|\b(von|mit|aus|für)[,;]|"
                    r"\b(von|dem|der|den|für|mit|aus|wie|als|in) \^\(\)|Vorlage:|^Eigenname", re.I)


def feinschliff(wort, text):
    """Reste und Verräterisches entfernen. None: Erklärung taugt nicht."""
    if LUECKE.search(text) or RAUS.search(text) or wort in RAUS_WORT:
        return None
    text = re.sub(r"\^\([^)]*\)|\^\S", "", text)
    text = re.sub(r"\s*\((siehe|vgl|vergleiche)[^)]*\)", "", text, flags=re.I)
    text = re.sub(r"\(\s+", "(", text)
    text = re.sub(r"^„([^„“]*)“$", r"\1", text)
    for _ in range(3):
        text = VORSATZ.sub("", text, 1)
    text = re.sub(r"\b(Chr|usw|etc|Jh)$", r"\1.", putzen(text))
    if len(text) < 8 or VERWEIS.search(text) or verraet(wort, text):
        return None
    return text


def schlicht(s):
    s = unicodedata.normalize("NFD", s.lower()).replace("ß", "ss").replace("œ", "oe").replace("æ", "ae")
    return re.sub(r"[^a-z0-9]", "", s)


def putzen(s):
    s = "".join(" " if unicodedata.category(c)[0] == "C" or c in "\u2028\u2029" else c for c in s)
    s = re.sub(r"\[\d+[a-z]?([,–-]\s*\d+[a-z]?)*\]", "", s).replace("|", "/")
    s = re.sub(r"\s+", " ", s)
    s = re.sub(r"\s+([,;.:)])", r"\1", s).strip(" ,;:–-")
    return re.sub(r"\.$", "", s)


def verraet(wort, text):
    """Steckt das Wort oder sein Stamm in der Erklärung, wäre die Lösung verraten."""
    w = schlicht(wort)
    stamm = w[: max(5, len(w) * 6 // 10)]
    return any(t.startswith(stamm) or (len(w) > 6 and stamm in t) for t in map(schlicht, re.split(r"[\s/,;()-]+", text)) if t)


def erklaerung(wort, sense):
    if sense.get("form_of") or sense.get("alt_of") or "form-of" in sense.get("tags", []):
        return None
    marken = sense.get("tags", []) + sense.get("raw_tags", [])
    if {"vulgar", "impolite"} & set(marken) or any(UNPASSEND.search(m) for m in sense.get("raw_tags", [])):
        return None
    g = [putzen(x) for x in sense.get("glosses", []) if isinstance(x, str)]
    g = [x for x in g if x]
    if not g:
        return None
    text = g[-1] if len(g) == 1 or len(g[-1]) >= 25 else g[-2] + ": " + g[-1]
    if len(text) > 240:  # nur an Satz- oder Sinngrenzen kürzen
        # nicht hinter Abkürzungen und Zahlen wie „z. B.“ oder „10.“ trennen
        kurz = max([m.start() for m in re.finditer(r"; |(?<=[a-zäöüß]{4})\. (?=[A-ZÄÖÜ])", text[:240])], default=-1)
        if kurz < 40:
            return None
        text = text[:kurz]
    if len(text) < 8 or text.count("(") != text.count(")") or VERWEIS.search(text):
        return None
    return feinschliff(wort, text)


def thema(sense, text):
    for t in sense.get("topics", []):
        if t in THEMA:
            return THEMA[t]
    roh = " ".join(sense.get("raw_tags", []))
    return next((k for k, r in THEMA2 if r.search(roh)), "") or next((k for k, r in THEMA3 if r.search(text)), "")


def fremdwort(e):
    kat = e.get("categories", []) + [k for s in e.get("senses", []) for k in s.get("categories", [])]
    herkunft = " ".join(e.get("etymology_texts", []))
    if HEIMISCH.search(herkunft):
        return "Fremdwort" in kat
    return "Fremdwort" in kat or any(ENTLEHNT.search(k) for k in kat) or bool(FREMD.search(herkunft))


def eigene():
    """Wörter aus dem eigenen Buch sollen ihre Wörterbuch-Erklärung in jedem Fall bekommen."""
    w = set()
    for d in ("woerter.js", "woerter2.js"):
        if os.path.exists(d):
            w |= {m.group(1) for m in re.finditer(r"^(?:var WOERTER=`)?([^|`\n/]+)\|[^|\n]+\|[a-z]!?", open(d, encoding="utf-8").read(), re.M)}
    return w


def zeilen(pfad):
    if pfad:
        with gzip.open(pfad, "rt", encoding="utf-8") as f:
            yield from f
        return
    bitte = urllib.request.Request(URL, headers={"User-Agent": "Wortschwindel (https://github.com/code-eikoff/Fremdwort-)"})
    with urllib.request.urlopen(bitte, timeout=120) as r, gzip.GzipFile(fileobj=r) as g:
        for z in g:
            yield z.decode("utf-8", "replace")


def main():
    from wordfreq import zipf_frequency
    buch, treffer, zahl = eigene(), {}, collections.Counter()
    for z in zeilen(sys.argv[1] if len(sys.argv) > 1 else ""):
        if '"lang_code": "de"' not in z and '"lang_code":"de"' not in z:
            continue
        try:
            e = json.loads(z)
        except ValueError:
            zahl["kaputt"] += 1
            continue
        wort = e.get("word", "")
        if e.get("lang_code") != "de" or e.get("pos") not in ("noun", "verb", "adj", "adv") or wort in treffer:
            continue
        zahl["deutsch"] += 1
        if not re.fullmatch(r"[A-Za-zÀ-ÿŒœ][A-Za-zÀ-ÿŒœ '’-]{2,39}", wort) or re.search(r"[A-ZÄÖÜ]{2}|-$", wort):
            continue
        if wort not in buch and not fremdwort(e):
            continue
        zahl["fremd"] += 1
        for s in e.get("senses", []):
            t = erklaerung(wort, s)
            if t:
                treffer[wort] = (t, thema(s, t), zipf_frequency(wort, "de") >= BEKANNT)
                break
    print("Gelesen:", dict(zahl), "| übernommen:", len(treffer), "| als Vorschlag:", sum(not x[2] for x in treffer.values()),
          "| aus dem eigenen Buch:", len(buch & set(treffer)), "von", len(buch))
    if len(treffer) < MINDESTENS:
        sys.exit("Zu wenige Treffer, wiktionary.txt bleibt unverändert.")
    with open(ZIEL, "w", encoding="utf-8", newline="\n") as f:
        f.write("# Wort|Erklärung|Thema. Quelle: Wiktionary, https://de.wiktionary.org, Lizenz CC BY-SA 4.0\n"
                "# (https://creativecommons.org/licenses/by-sa/4.0/deed.de). Autoren: siehe Versionsgeschichte des jeweiligen Eintrags.\n"
                "# Geändert: ausgewählt, je Wort eine Bedeutung, teils gekürzt. Erzeugt von scripts/woerterbuch.py, nicht von Hand ändern.\n")
        for w in sorted(treffer, key=lambda x: (schlicht(x), x)):
            t, th, bekannt = treffer[w]
            f.write(f"{w}|{t}|{th}{'!' if bekannt else ''}\n")


if __name__ == "__main__":
    main()
