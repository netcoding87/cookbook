// @vitest-environment jsdom
import { ChakraProvider, defaultSystem } from '@chakra-ui/react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Loading } from './Loading'

afterEach(cleanup)

describe('Loading', () => {
  it('announces a generic status by default', () => {
    render(
      <ChakraProvider value={defaultSystem}>
        <Loading />
      </ChakraProvider>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Wird geladen …')
  })

  it('announces what is loading', () => {
    render(
      <ChakraProvider value={defaultSystem}>
        <Loading label="Rezept wird geladen …" />
      </ChakraProvider>,
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      'Rezept wird geladen …',
    )
  })
})
