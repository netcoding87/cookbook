import { useState } from 'react'
import { IconButton, Input, NativeSelect, Table } from '@chakra-ui/react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { LuTrash2 } from 'react-icons/lu'
import type { DragEndEvent } from '@dnd-kit/core'
import type { RecipeIngredient } from '@/lib/recipe'
import { recipeUnits } from '@/lib/recipe-options'

type IngredientRowProps = {
  id: string
  index: number
  ingredient: RecipeIngredient
  empty: boolean
  disabled: boolean
  onChange: (patch: Partial<RecipeIngredient>) => void
  onRemove: () => void
}

function IngredientRow({
  id,
  index,
  ingredient,
  empty,
  disabled,
  onChange,
  onRemove,
}: IngredientRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    isDragging,
    transform,
    transition,
  } = useSortable({
    id,
    disabled: empty || disabled,
    attributes: { role: 'row', roleDescription: 'sortierbare Zutat' },
  })

  return (
    <Table.Row
      _focusVisible={{
        outline: '2px solid',
        outlineColor: 'colorPalette.focusRing',
      }}
      aria-label={empty ? undefined : `Zutat ${index + 1} verschieben`}
      cursor={empty || disabled ? undefined : 'grab'}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget) listeners?.onKeyDown(event)
      }}
      onPointerDown={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('button, select')
        )
          return
        listeners?.onPointerDown(event)
      }}
      position="relative"
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      touchAction={empty || disabled ? undefined : 'none'}
      zIndex={isDragging ? 1 : undefined}
      {...(!empty && !disabled ? attributes : {})}
    >
      <Table.Cell p={1}>
        <Input
          aria-label={`Menge ${index + 1}`}
          minW={0}
          onChange={(event) => onChange({ amount: event.target.value || null })}
          size="sm"
          value={ingredient.amount ?? ''}
        />
      </Table.Cell>
      <Table.Cell p={1}>
        <NativeSelect.Root minW={0} size="sm" width="full">
          <NativeSelect.Field
            aria-label={`Einheit ${index + 1}`}
            minW={0}
            onChange={(event) => onChange({ unit: event.target.value || null })}
            pe={6}
            ps={2}
            value={ingredient.unit ?? ''}
          >
            <option value="">Keine</option>
            {recipeUnits.map((unit) => (
              <option key={unit.id} value={unit.id}>
                {unit.name}
              </option>
            ))}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
      </Table.Cell>
      <Table.Cell colSpan={empty ? 2 : 1} p={1}>
        <Input
          aria-label={`Zutat ${index + 1}`}
          minW={0}
          onChange={(event) => onChange({ name: event.target.value })}
          size="sm"
          value={ingredient.name}
        />
      </Table.Cell>
      {!empty && (
        <Table.Cell p={1}>
          <IconButton
            aria-label={`Zutat ${index + 1} entfernen`}
            onClick={onRemove}
            size="xs"
            type="button"
            variant="outline"
          >
            <LuTrash2 aria-hidden="true" />
          </IconButton>
        </Table.Cell>
      )}
    </Table.Row>
  )
}

export function IngredientTable({
  disabled,
  ingredients,
  onChange,
}: {
  disabled: boolean
  ingredients: Array<RecipeIngredient>
  onChange: (ingredients: Array<RecipeIngredient>) => void
}) {
  const [ids, setIds] = useState<Array<string>>(() =>
    Array.from({ length: ingredients.length + 1 }, () => crypto.randomUUID()),
  )
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  )

  function moveIngredient({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    const from = ids.indexOf(String(active.id))
    const to = ids.indexOf(String(over.id))
    if (from < 0 || to < 0 || to >= ingredients.length) return
    setIds((current) => arrayMove(current, from, to))
    onChange(arrayMove(ingredients, from, to))
  }

  function setIngredient(index: number, patch: Partial<RecipeIngredient>) {
    if (index === ingredients.length) {
      if (!Object.values(patch).some(Boolean)) return
      const nextId = crypto.randomUUID()
      setIds((current) => [...current, nextId])
      onChange([
        ...ingredients,
        { name: '', amount: null, unit: null, ...patch },
      ])
    } else {
      onChange(
        ingredients.map((item, i) =>
          i === index ? { ...item, ...patch } : item,
        ),
      )
    }
  }

  function removeIngredient(index: number) {
    setIds((current) => current.filter((_, i) => i !== index))
    onChange(ingredients.filter((_, i) => i !== index))
  }

  const rowNumber = (id: string | number) => ids.indexOf(String(id)) + 1

  return (
    <DndContext
      accessibility={{
        screenReaderInstructions: {
          draggable:
            'Drücke die Leertaste zum Aufnehmen, die Pfeiltasten zum Verschieben und erneut die Leertaste zum Ablegen. Escape bricht den Vorgang ab.',
        },
        announcements: {
          onDragStart: ({ active }) =>
            `Zutat ${rowNumber(active.id)} aufgenommen.`,
          onDragOver: ({ over }) =>
            over
              ? `Position ${rowNumber(over.id)}.`
              : 'Außerhalb der Zutatenliste.',
          onDragEnd: ({ over }) =>
            over
              ? `Zutat auf Position ${rowNumber(over.id)} abgelegt.`
              : 'Verschieben abgebrochen.',
          onDragCancel: () => 'Verschieben abgebrochen.',
        },
      }}
      collisionDetection={closestCenter}
      onDragEnd={moveIngredient}
      sensors={sensors}
    >
      <Table.Root
        aria-label="Zutaten"
        size="sm"
        tableLayout="fixed"
        width="full"
      >
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeader p={1} width="20%">
              Menge
            </Table.ColumnHeader>
            <Table.ColumnHeader p={1} width={{ base: '36%', sm: '28%' }}>
              Einheit
            </Table.ColumnHeader>
            <Table.ColumnHeader p={1}>Zutat</Table.ColumnHeader>
            <Table.ColumnHeader p={1} width="10" />
          </Table.Row>
        </Table.Header>
        <SortableContext
          items={ids.slice(0, ingredients.length)}
          strategy={verticalListSortingStrategy}
        >
          <Table.Body>
            {[...ingredients, { name: '', amount: null, unit: null }].map(
              (ingredient, index) => (
                <IngredientRow
                  disabled={disabled}
                  empty={index === ingredients.length}
                  id={ids[index]}
                  index={index}
                  ingredient={ingredient}
                  key={ids[index]}
                  onChange={(patch) => setIngredient(index, patch)}
                  onRemove={() => removeIngredient(index)}
                />
              ),
            )}
          </Table.Body>
        </SortableContext>
      </Table.Root>
    </DndContext>
  )
}
