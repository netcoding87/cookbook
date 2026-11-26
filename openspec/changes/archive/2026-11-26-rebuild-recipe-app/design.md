# Design

## Context

Die Legacy-Anwendung dient ausschließlich als Referenz. Die neue Anwendung
orientiert sich an der Struktur von checkpad und verwendet PostgreSQL als
dauerhafte Datenquelle.

## Goals / Non-Goals

- Rezepte nach ID anlegen, auflisten und löschen, auch bei gleichen Namen.
- Änderungen über ElectricSQL und TanStack DB zwischen Clients synchronisieren.
- Lokal per Compose-Override PostgreSQL bereitstellen; im Deployment einen
  externen PostgreSQL-Server verwenden.
- Keine Anmeldung, Datenmigration, Rezeptbearbeitung oder weiteren Rezeptfelder.

## Decisions

- TanStack Start stellt Oberfläche und serverseitige APIs bereit; Chakra UI v3
  implementiert die Oberfläche.
- Drizzle verwaltet Schema und Migrationen. ElectricSQL synchronisiert
  PostgreSQL-Daten über einen serverseitigen Proxy in eine TanStack-Collection;
  Schreibzugriffe laufen über die Anwendung und geben die Transaktions-ID zur
  Synchronisierung zurück.
- Die produktive Compose-Datei enthält keine PostgreSQL-Instanz; das lokale
  Override ergänzt eine persistente PostgreSQL-Instanz mit logischer Replikation.
- Der Zugriff muss außerhalb der Anwendung geschützt werden, solange es keine
  Authentifizierung gibt.

## Risks / Trade-offs

- ElectricSQL benötigt logische Replikation und passende Rechte auf dem externen
  PostgreSQL-Server.
- Fehler bei Datenbank oder Synchronisierung müssen sichtbar bleiben; optimistische
  Änderungen dürfen nicht fälschlich als dauerhaft gespeichert erscheinen.
- Unauthentifizierte Schreibzugriffe sind für eine öffentliche Anwendung ungeeignet.
