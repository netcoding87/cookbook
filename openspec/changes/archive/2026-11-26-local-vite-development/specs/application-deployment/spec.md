## MODIFIED Requirements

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
