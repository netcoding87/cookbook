// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Route as EditRoute } from './_app.$id.edit'
import { Route as ViewRoute } from './_app.$id.index'
import { Route as NewRoute } from './_app.new'

afterEach(cleanup)

describe('recipe route pending components', () => {
  it.each([
    ['reading view', ViewRoute, 'Rezept wird geladen …'],
    ['editor', EditRoute, 'Rezept wird geladen …'],
    ['new recipe', NewRoute, 'Rezeptformular wird geladen …'],
  ])('announces what the %s is loading', (_name, route, label) => {
    const Pending = route.options.pendingComponent
    if (!Pending) throw new Error('Route has no pending component')
    render(
      <ChakraProvider value={defaultSystem}>
        <Pending />
      </ChakraProvider>,
    )
    expect(screen.getByRole('status')).toHaveTextContent(label)
  })
})
