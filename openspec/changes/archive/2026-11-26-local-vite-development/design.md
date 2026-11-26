# Design

## Context

Die Produktions-Compose-Datei enthält die App und ElectricSQL. Das lokale
Override ergänzt PostgreSQL und wird beim lokalen Compose-Start automatisch
einbezogen.

## Goals / Non-Goals

- Lokal standardmäßig nur PostgreSQL und ElectricSQL über Compose starten.
- Die App lokal über den Vite-Server ausführen und diesen Weg dokumentieren.
- Die produktive Compose-Datei und das Deployment nicht verändern.

## Decisions

Das lokale Override weist dem App-Service ein eigenes Compose-Profil zu. Dadurch
ist er beim normalen lokalen Compose-Start nicht aktiv, während die produktive
Compose-Datei den App-Service unverändert startet. Die README beschreibt die
Migrationen und den Vite-Start als getrennte Schritte.

## Risks / Trade-offs

Ein bereits laufender App-Container aus einer älteren Konfiguration wird durch
die Profiländerung nicht automatisch angehalten und kann den Vite-Port belegen.
