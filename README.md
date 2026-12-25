# Wortschwindel

Fremdwörter-Spiel für den Fernseher und Handys, auch ganz ohne Fernseher. Reihum sucht einer ein Fremdwort aus, alle anderen erfinden eine Erklärung dazu. Wer glaubwürdig schwindelt, sammelt die Stimmen der anderen.

App: https://code-eikoff.github.io/Fremdwort-/

## Einrichtung

Settings → Pages → Source „Deploy from a branch“ → Branch „main“ → Save.

## Ablauf

1. Wer dran ist, sucht ein Wort aus: Zufallsvorschläge, Wörterbuch (Suche oder A–Z), Wiktionary oder ein eigenes.
2. Alle anderen sehen nur das Wort und schreiben eine Erklärung. Kennt jemand das Wort, tippt er „Ich kenne das Wort“, dann wird ein neues ausgesucht.
3. Wer dran ist, prüft kurz die Einsendungen und liest alle samt der richtigen vor.
4. Danach erscheinen alle Erklärungen, und jeder stimmt für eine fremde ab.
5. Je Stimme für die eigene Erklärung gibt es einen Punkt, fürs Erkennen der richtigen auch einen.

Mindestens 3, höchstens 10 Handys.

## Ohne Fernseher

„Nur mit Handys spielen“: Das erste Handy leitet das Spiel und spielt selbst mit. Die Seite muss dort offen bleiben. Nach einem Neuladen geht das Spiel weiter.

## Einstellungen

Spielende, Zeit zum Schreiben und Abstimmen, Punkte je Stimme, fürs Erkennen und als Bonus fürs Vorlesen, „Kenne das Wort“, Woher die Wörter kommen, Zahl der Vorschläge, Länge der Erklärung, Erklärungen schon beim Vorlesen zeigen, Stimme ändern, Weiter nach der Auflösung, wann ein Handy als weg gilt. Neue Einstellungen kommen in `app.js` in die Liste `SETS`.

## Dateien

- `woerter.js`, `woerter2.js`: eigenes Buch mit rund 1.700 selbst formulierten Einträgen, je Zeile `Wort|Erklärung|Thema`
- `wiktionary.txt`: Fremdwörter mit den Erklärungen aus dem Wiktionary (CC BY-SA 4.0, siehe `LIZENZ-WIKTIONARY.md`). Steht ein Wort in beiden Büchern, gilt diese Erklärung.
- `scripts/woerterbuch.py`, `scripts/laden.sh`, `.github/workflows/woerterbuch.yml`: erzeugen `wiktionary.txt`. Neu laden: Actions → „Wörterbuch laden“ → „Run workflow“.
- `app.js`, `index.html`: Spielleitung, Fernseher und Handy

## Datenschutz und Quellen

- Profile liegen nur auf dem jeweiligen Gerät. Handys und Host sprechen über öffentliche MQTT-Vermittler, Ende-zu-Ende verschlüsselt (AES-GCM). Der Schlüssel entsteht aus dem Code der Runde, der täglich wechselt.
- Die Suche im Wiktionary geht direkt vom Handy an de.wiktionary.org. Erklärungen von dort stehen unter CC BY-SA 4.0 und werden im Spiel so gekennzeichnet.
