# Proposal

## Why

Die lokale Entwicklung soll ausschließlich über den Vite-Server auf dem Host
statt über einen App-Container erfolgen.

## What Changes

- Der lokale Compose-Standard startet nur PostgreSQL und ElectricSQL.
- Die README beschreibt einen einzigen lokalen Entwicklungsablauf mit Vite.
- Das produktive Compose-Setup mit App-Container bleibt unverändert.

## Capabilities

### New Capabilities

Keine.

### Modified Capabilities

- `application-deployment`: Lokaler Compose-Start und Vite-Entwicklung werden
  eindeutig voneinander abgegrenzt.

## Impact

Betroffen sind das lokale Compose-Override, die README und die Agentenregeln.
Das Deployment mit der produktiven Compose-Datei bleibt unverändert.
