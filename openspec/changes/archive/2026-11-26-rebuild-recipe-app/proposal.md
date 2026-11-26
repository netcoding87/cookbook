# Proposal

## Why

Die bisherige Electron-Anwendung basiert auf veralteter Infrastruktur. Ein
unabhängiger Neubau schafft eine wartbare Grundlage für die zukünftige
Rezeptverwaltung.

## What Changes

- **BREAKING**: Die bisherige Anwendung wird unverändert nach `legacy/`
  verschoben; im Projekt-Root entsteht eine neue Webanwendung.
- Rezepte mit Namen und eindeutiger ID können angezeigt, angelegt und gelöscht
  werden; gleiche Namen sind zulässig.
- PostgreSQL, ElectricSQL und TanStack DB ermöglichen persistente und
  synchronisierte Daten. Lokal läuft PostgreSQL in Docker, im Deployment extern.
- OpenSpec, Agentenregeln und Entwicklungsdokumentation bilden den Workflow ab.

## Capabilities

### New Capabilities

- `recipe-management`: Rezepte anzeigen, anlegen und löschen.
- `application-deployment`: Lokaler Betrieb und Deployment mit externer Datenbank.

### Modified Capabilities

Keine.

## Impact

Neues TypeScript-Projekt mit TanStack Start, TanStack DB, ElectricSQL, Drizzle,
PostgreSQL und Chakra UI. Die erste Version hat keine Anmeldung und darf nicht
ungeschützt öffentlich bereitgestellt werden. Eine Migration bestehender Daten
und die Bearbeitung von Rezepten sind nicht Teil dieser Änderung.
