export const difficultyLabels = {
  easy: 'Einfach',
  medium: 'Mittel',
  hard: 'Schwer',
} as const

export const difficultyColorPalettes = {
  easy: 'green',
  medium: 'yellow',
  hard: 'red',
} as const

export const recipeCategories = [
  { id: '1', name: 'Hauptgerichte', parent: null },
  { id: '2', name: 'Suppen', parent: null },
  { id: '3', name: 'Salate', parent: null },
  { id: '4', name: 'Desserts', parent: null },
  { id: '5', name: 'Fingerfood / Snacks', parent: null },
  { id: '6', name: 'Kuchen', parent: null },
  { id: '7', name: 'Torte', parent: null },
  { id: '8', name: 'Kekse', parent: null },
  { id: '9', name: 'Getränke', parent: null },
  { id: '10', name: 'Sonstiges', parent: null },
  { id: '11', name: 'Dips', parent: '10' },
  { id: '12', name: 'Marmeladen', parent: '10' },
  { id: '13', name: 'Saucen', parent: '10' },
] as const

export const recipeUnits = [
  { id: '2', name: 'B' },
  { id: '3', name: 'Bl' },
  { id: '4', name: 'Bd' },
  { id: '5', name: 'Dose' },
  { id: '6', name: 'EL' },
  { id: '7', name: 'g' },
  { id: '8', name: 'kg' },
  { id: '9', name: 'l' },
  { id: '10', name: 'ml' },
  { id: '11', name: 'Msp' },
  { id: '12', name: 'Pk' },
  { id: '13', name: 'Prise' },
  { id: '14', name: 'St' },
  { id: '15', name: 'Stange' },
  { id: '16', name: 'Tas' },
  { id: '17', name: 'TL' },
  { id: '18', name: 'Würfel' },
] as const
