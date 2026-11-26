## ADDED Requirements

### Requirement: Lokaler Betrieb

Das System SHALL lokal PostgreSQL über ein Compose-Override bereitstellen und
Rezeptdaten über Container-Neustarts hinweg erhalten.

#### Scenario: Lokale Datenbank starten

- **WHEN** die lokale Compose-Konfiguration gestartet wird
- **THEN** steht PostgreSQL mit aktivierter logischer Replikation zur Verfügung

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
