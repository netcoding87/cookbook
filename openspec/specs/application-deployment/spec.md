# application-deployment Specification

## Purpose

Die Anwendung lokal und mit einer externen PostgreSQL-Instanz betreiben und
den erforderlichen Zugriffsschutz für die Version ohne Anmeldung sicherstellen.

## Requirements

### Requirement: Lokaler Betrieb

Das System SHALL lokal PostgreSQL über ein Compose-Override bereitstellen und
Rezeptdaten über Container-Neustarts hinweg erhalten. Der lokale
Compose-Standard SHALL nur PostgreSQL und ElectricSQL starten; die App SHALL
lokal über den Vite-Entwicklungsserver auf dem Host ausgeführt werden.

#### Scenario: Lokale Datenbank starten

- **WHEN** die lokale Compose-Konfiguration gestartet wird
- **THEN** steht PostgreSQL mit aktivierter logischer Replikation zur Verfügung

#### Scenario: Lokale Entwicklung starten

- **WHEN** die lokale Compose-Konfiguration ohne zusätzliches Profil gestartet wird
- **THEN** laufen PostgreSQL und ElectricSQL, aber kein App-Container
- **AND** die App wird mit dem lokalen Vite-Entwicklungsserver gestartet

### Requirement: Externer PostgreSQL-Server

Die produktive Compose-Konfiguration MUST ohne lokale PostgreSQL-Instanz
auskommen und einen konfigurierten externen Server verwenden.

#### Scenario: Deployment konfigurieren

- **WHEN** nur die produktive Compose-Datei verwendet wird
- **THEN** verbinden sich Anwendung und ElectricSQL mit dem externen PostgreSQL

### Requirement: Schutz ohne Anmeldung

Die erste Version SHALL als nicht authentifiziert dokumentiert werden und MUST
vor einer öffentlichen Bereitstellung durch externe Zugriffskontrolle geschützt
werden.

#### Scenario: Betriebsdokumentation lesen

- **WHEN** ein Betreiber das Deployment vorbereitet
- **THEN** wird er auf die fehlende Anmeldung und den erforderlichen Zugriffsschutz hingewiesen
