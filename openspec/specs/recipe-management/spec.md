# recipe-management Specification

## Purpose

Rezepte mit eindeutiger Identität dauerhaft verwalten und ihre Änderungen
zwischen Benutzern synchronisieren.

## Requirements

### Requirement: Rezepte anzeigen

Das System SHALL gespeicherte Rezepte mit ihrem Namen anzeigen und Änderungen
anderer Clients synchronisieren.

#### Scenario: Gespeicherte Rezepte

- **WHEN** ein Benutzer die Anwendung öffnet
- **THEN** werden die gespeicherten Rezepte angezeigt

### Requirement: Rezepte anlegen

Das System SHALL Rezepte mit einer eindeutigen ID und einem nicht leeren Namen
dauerhaft speichern. Derselbe Name MUST mehrfach zulässig sein.

#### Scenario: Gleicher Name

- **WHEN** zwei Rezepte mit demselben gültigen Namen angelegt werden
- **THEN** werden zwei unabhängig identifizierbare Rezepte gespeichert

#### Scenario: Leerer Name

- **WHEN** ein leerer oder nur aus Leerzeichen bestehender Name eingegeben wird
- **THEN** wird kein Rezept gespeichert und ein Fehler angezeigt

### Requirement: Rezepte löschen

Das System SHALL ein Rezept anhand seiner ID löschen, ohne andere Rezepte mit
demselben Namen zu verändern.

#### Scenario: Ein Rezept löschen

- **WHEN** ein Benutzer ein Rezept löscht
- **THEN** verschwindet nur das ausgewählte Rezept dauerhaft aus der Liste

### Requirement: Fehler anzeigen

Das System SHALL Fehler beim Laden, Anlegen und Löschen sichtbar melden.

#### Scenario: Speichern schlägt fehl

- **WHEN** ein Rezept nicht gespeichert werden kann
- **THEN** wird der Fehler angezeigt und kein dauerhafter Erfolg vorgetäuscht
