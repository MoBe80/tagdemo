# Datenquellen für Tag-Wolke Demo

## Neue Datenquelle hinzufügen

### Einfach JSON-Datei erstellen

1. **JSON-Datei erstellen**: Erstelle eine neue `.json`-Datei in diesem Verzeichnis
2. **Datenstruktur beachten**: Verwende das folgende Format:
   ```json
   [
     { "id": 1, "label": "Beispiel Label", "tags": ["tag1", "tag2", "tag3"] },
     { "id": 2, "label": "Weiteres Beispiel", "tags": ["tag2", "tag4", "tag5"] }
   ]
   ```
3. **Automatische Erkennung**: Die Anwendung erkennt automatisch neue JSON-Dateien beim nächsten Laden
4. **Dateiname wird zur Auswahl angezeigt** (z.B. `meine-daten.json`)

## Datenformat

Jede JSON-Datei sollte ein Array von Objekten enthalten:

```json
[
  {
    "id": 1,           // Eindeutige ID (Zahl)
    "label": "Name",   // Anzeigename (String)
    "tags": ["tag1", "tag2"]  // Array von Tags (Strings)
  }
]
```

## Tipps

- **IDs sollten eindeutig sein** innerhalb einer Datenquelle
- **Tags sind case-sensitive** aber werden lowercase für Vergleiche verwendet
- **Bindestriche in Dateinamen** werden automatisch zu Leerzeichen in der Anzeige
- **Verwende aussagekräftige Tags** für bessere Filterung
