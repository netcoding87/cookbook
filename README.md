# Cookbook

> Eine Webanwendung zur Rezeptverwaltung mit TanStack Start, TanStack DB,
> ElectricSQL und PostgreSQL.

Cookbook ermöglicht es, Rezepte anzuzeigen, mit einem Namen anzulegen und zu
löschen. Jedes Rezept besitzt eine eindeutige ID, sodass gleiche Namen mehrfach
vorkommen dürfen. Die Bearbeitung und weitere Rezeptfelder folgen später.

> **Sicherheit:** Die Anwendung hat derzeit keine Anmeldung. Jeder mit Zugriff
> kann Rezepte lesen, anlegen und löschen. App und ElectricSQL dürfen nicht
> ungeschützt öffentlich erreichbar sein. Vor einem öffentlichen Deployment ist
> eine geeignete externe Zugriffskontrolle erforderlich.

## Architektur

```text
Browser: React + Chakra UI + TanStack DB Collection
   |                               |
   | Mutationen                    | Shape-Proxy
   v                               v
TanStack Start API             ElectricSQL
   |                               |
   +----------> PostgreSQL <-------+
                 Drizzle
```

### Architekturprinzipien

- **Persistenz:** PostgreSQL ist die dauerhafte Datenquelle.
- **Synchronisierung:** ElectricSQL überträgt Rezeptänderungen in eine
  TanStack-DB-Collection. Änderungen anderer Clients werden angezeigt.
- **Schreibzugriffe:** Die App-API schreibt in PostgreSQL und gibt eine
  Transaktions-ID zurück, damit die Collection auf die Synchronisierung warten
  kann.
- **Typsicherheit:** TypeScript im Strict-Modus und serverseitige Validierung
  unterstützen die einheitliche Verarbeitung von Rezeptdaten.
- **Schema und Migrationen:** Drizzle verwaltet das Datenbankschema und die
  Migrationen.
- **Routing:** TanStack Start verwendet dateibasierte Routen. Die Rezeptseite
  wird aktuell clientseitig gerendert.

## Projektstruktur

```text
cookbook/
├── src/
│   ├── components/
│   │   ├── recipes/          # Rezeptoberfläche
│   │   └── ui/               # Chakra-UI-Snippets und Provider
│   ├── db/                   # Schema, Datenbankverbindung und Collection
│   ├── lib/                  # Gemeinsame Validierung
│   ├── routes/               # Seiten und serverseitige APIs
│   ├── router.ts             # Router-Konfiguration
│   └── routeTree.gen.ts      # Generierter Routenbaum
├── drizzle/                  # Generierte Datenbankmigrationen
├── openspec/                 # Spezifikationen und Changes
├── legacy/                   # Bisherige Electron-Anwendung als Referenz
├── Dockerfile                # App-Image und Migrationsstart
├── docker-compose.yaml       # Produktionskonfiguration ohne PostgreSQL
├── docker-compose.override.yaml # Lokales PostgreSQL und lokale Ports
└── AGENTS.md                 # Hinweise für KI-Agenten
```

Die Legacy-Anwendung und ihre Daten werden nicht migriert. Der Neubau
verwendet einen eigenen Datenbestand.

## Getting Started

### Voraussetzungen

- **Node.js 24.12.0** und npm für die lokale Entwicklung; die Node-Version ist
  auch für [Volta](https://volta.sh/) in `package.json` hinterlegt.
- **Docker und Docker Compose** für PostgreSQL und ElectricSQL.
- **Git** für die Versionsverwaltung.
- **OpenSpec CLI** für spezifikationsgetriebene Entwicklung:
  <https://openspec.dev/>.

### Ersteinrichtung

1. **Repository klonen**

   ```bash
   git clone <repository-url>
   cd cookbook
   ```

2. **Abhängigkeiten installieren**

   ```bash
   npm ci
   ```

3. **Umgebungsvariablen anlegen**

   ```bash
   cp .env.example .env
   ```

   Falls bereits eine `.env` existiert, diese nicht überschreiben. Die
   Platzhalter in der Datei durch lokale Werte ersetzen. Datenbankname,
   Benutzername und Passwort müssen in den PostgreSQL-Variablen und beiden
   Datenbank-URLs übereinstimmen. `ELECTRIC_URL` für den Zugriff vom Host auf
   `http://localhost:3001` setzen. URL-Sonderzeichen in Zugangsdaten
   müssen in den URLs kodiert werden.

4. **Docker-Dienste starten**

   ```bash
   docker compose up -d
   ```

   Compose verwendet lokal sowohl `docker-compose.yaml` als auch
   `docker-compose.override.yaml`. Es startet PostgreSQL und ElectricSQL im
   Hintergrund; die App wird lokal mit Vite gestartet.

5. **Datenbankmigrationen anwenden**

   ```bash
   npm run db:migrate
   ```

   PostgreSQL muss dazu erreichbar sein. Den Status der Docker-Dienste kannst
   du bei Bedarf prüfen:

   ```bash
   docker compose ps
   docker compose logs postgres electric
   ```

6. **Entwicklungsserver starten**

   ```bash
   npm run dev
   ```

7. **App öffnen**

   Die Anwendung ist unter <http://localhost:5371> erreichbar.

### Lokale Dienste

| Dienst      | Adresse                           | Zweck                       |
| ----------- | --------------------------------- | --------------------------- |
| Vite-App    | <http://localhost:5371>           | Lokale Rezeptverwaltung     |
| PostgreSQL  | `127.0.0.1:15432`                 | Persistente Datenbank       |
| ElectricSQL | <http://localhost:3001/v1/health> | Synchronisierung und Status |

Die Docker-Ports sind nur an `127.0.0.1` gebunden. PostgreSQL-Daten liegen in einem
benannten Docker-Volume und bleiben bei `docker compose down` erhalten. Die
PostgreSQL-Initialisierungsvariablen werden bei der ersten Erstellung eines
leeren Datenverzeichnisses verwendet; spätere Änderungen an `.env` ändern
einen bereits angelegten Datenbankbenutzer nicht automatisch.

Bei einem Portkonflikt durch einen noch laufenden App-Container aus einer älteren
lokalen Konfiguration kann dieser mit `docker compose stop app` angehalten
werden.

### Umgebungsvariablen

| Variable               | Verwendung                                                 |
| ---------------------- | ---------------------------------------------------------- |
| `APP_DB_NAME`          | Datenbankname beim ersten lokalen PostgreSQL-Start         |
| `APP_DB_USER`          | Datenbankbenutzer beim ersten lokalen PostgreSQL-Start     |
| `APP_DB_PASSWORD`      | Passwort beim ersten lokalen PostgreSQL-Start              |
| `DATABASE_URL`         | PostgreSQL-Verbindung für Migrationen und App auf dem Host |
| `COMPOSE_DATABASE_URL` | PostgreSQL-Verbindung für App und ElectricSQL in Compose   |
| `ELECTRIC_URL`         | ElectricSQL-Adresse für die App auf dem Host               |

Im Deployment erhält die App ihre eigene `ELECTRIC_URL` für das interne
Netzwerk; `DATABASE_URL` im App-Container wird aus `COMPOSE_DATABASE_URL`
gesetzt. Die Beispielkonfiguration ist für die lokale Entwicklung gedacht;
Zugangsdaten gehören nicht ins Repository.

## Datenbank und Synchronisierung

### Migrationen

```bash
npm run db:generate  # Migration nach einer Schemaänderung erzeugen
npm run db:migrate   # Vorhandene Migrationen anwenden
```

Bei lokaler Host-Entwicklung muss PostgreSQL erreichbar und `DATABASE_URL`
gesetzt sein. Im App-Container werden vorhandene Migrationen beim Start
angewendet. Generierte Migrationen und Metadaten gehören zum Projekt.

### API-Endpunkte

| Methode  | Pfad                    | Funktion                          |
| -------- | ----------------------- | --------------------------------- |
| `GET`    | `/api/electric/recipes` | ElectricSQL-Shape-Proxy zum Lesen |
| `POST`   | `/api/recipes`          | Rezept anlegen                    |
| `DELETE` | `/api/recipes`          | Rezept anhand seiner ID löschen   |

Die erste Version bietet keine Bearbeitung und keine Anmeldung. Fehler beim
Anlegen, Löschen oder bei der Synchronisierung werden in der Oberfläche
angezeigt.

## Tests und Codequalität

```bash
npm run test       # Vitest-Tests einmal ausführen
npm run typecheck  # TypeScript prüfen
npm run lint       # ESLint ausführen
npm run format     # Formatierung mit Prettier prüfen
npm run build      # Produktions-Build erstellen
```

Tests liegen zusammen mit dem zugehörigen Quellcode. Neue oder geänderte
Funktionen sollen durch gezielte Tests abgedeckt werden. Die Prüfungen werden
derzeit nicht durch einen projektspezifischen Pre-commit-Hook erzwungen und
sollten vor einem Commit manuell ausgeführt werden.

### Coding Guidelines

- TypeScript im Strict-Modus; für Anwendungsimporte `@/*` verwenden.
- Prettier: einfache Anführungszeichen, keine Semikolons, abschließende Kommas.
- Bestehende Bibliotheksfunktionen und etablierte Standards bevorzugen.
- Fehler bei Speicherung und Synchronisierung sichtbar behandeln.
- Den generierten Routenbaum und Drizzle-Metadaten nicht manuell bearbeiten.

### React Conventions

- JSX-Props alphabetisch sortieren; Spread-Props stehen zuletzt.
- Chakra-UI-Snippets in `src/components/ui/` bleiben wie upstream und werden
  nicht nach dieser Prop-Konvention umsortiert.

## Deployment mit Dokploy

1. Eine eigenständige PostgreSQL-Instanz bereitstellen und sichern. ElectricSQL
   benötigt logische Replikation (`wal_level=logical`) und einen Datenbanknutzer
   mit den erforderlichen Replikations- und Schema-Rechten.
2. In Dokploy das Repository als Compose-Projekt konfigurieren und ausdrücklich
   **nur** `docker-compose.yaml` auswählen; das lokale Override darf nicht
   eingebunden werden.
3. `COMPOSE_DATABASE_URL` als Dokploy-Umgebungsvariable auf den externen
   PostgreSQL-Server setzen. Zugangsdaten mit URL-Sonderzeichen müssen in der
   Verbindungs-URL URL-kodiert sein. Geeignete TLS-Einstellungen für die
   Datenbankverbindung verwenden.
4. App und ElectricSQL müssen den PostgreSQL-Server über das Docker-Netzwerk
   erreichen können. ElectricSQL bleibt netzintern; Dokploy routet zur App auf
   Container-Port `3000`. Die App führt Migrationen vor dem Start aus.
5. Den Zugriff extern absichern und Backups sowie Wiederherstellung einrichten.
   Die Beispielkonfiguration enthält keine Produktions-Zugangsdaten.

Das Compose-Setup wurde lokal geprüft; ein tatsächliches Deployment auf dem
vorhandenen Dokploy-Server wurde nicht durchgeführt.

## Git und OpenSpec

Jedes Feature entsteht auf einem separaten Feature-Branch. Commits folgen
[Conventional Commits](https://www.conventionalcommits.org/), zum Beispiel
`feat(recipes): add recipe creation`.

OpenSpec nutzt das Schema `spec-driven`. Neue Features werden vor der
Implementierung als Change mit Proposal, Design, Specs und Tasks beschrieben.
Aufgaben und Specs werden während der Umsetzung aktuell gehalten und nach
Prüfung archiviert. Beispielsweise:

```bash
openspec new change <name>
openspec status --change <name>
openspec instructions apply --change <name>
openspec validate <name> --strict
```

Weitere verbindliche Hinweise für KI-Agenten stehen in [AGENTS.md](./AGENTS.md).
README und Agentenregeln sind lebende Dokumente und werden bei relevanten
Änderungen aktualisiert.
