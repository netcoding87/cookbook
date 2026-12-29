# Spec Delta

## MODIFIED Requirements

### Requirement: Choose predefined categories and units

The system SHALL offer the predefined category and unit lists, including
their category hierarchy. A recipe SHALL have at most one category, and each
ingredient SHALL have at most one unit; both are optional.

#### Scenario: Categories

- **WHEN** a user chooses a category
- **THEN** the available categories are Hauptgerichte, Suppen, Salate, Desserts, Fingerfood / Snacks, Kuchen, Torte, Kekse, Getränke, and Sonstiges
- **AND** Dips, Marmeladen, and Saucen are available as children of Sonstiges

#### Scenario: Units

- **WHEN** a user chooses an ingredient unit
- **THEN** the available units are B, Bl, Bd, Dose, EL, g, kg, l, ml, Msp, Pk, Prise, St, Stange, Tas, TL, and Würfel
- **AND** the user can choose no unit

#### Scenario: Reject unknown choices

- **WHEN** a request contains a category or unit outside the predefined lists
- **THEN** the server rejects the invalid recipe data
