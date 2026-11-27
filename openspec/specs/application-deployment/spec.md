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

### Requirement: Provide protected application access

The production deployment SHALL expose recipe functionality only through the
authenticated application and protect ElectricSQL from direct public access.

#### Scenario: Unauthenticated access

- **WHEN** an unauthenticated user calls a recipe API or recipe synchronization
- **THEN** they receive no recipe data and cannot change recipes

#### Scenario: Configure authentication

- **WHEN** an operator configures the application for production
- **THEN** they provide the required authentication and OAuth secrets and email delivery as secure runtime configuration
- **AND** they do not store secrets in the repository
