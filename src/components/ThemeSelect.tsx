import {
  ClientOnly,
  IconButton,
  Menu,
  Portal,
  Skeleton,
} from '@chakra-ui/react'
import { useTheme } from 'next-themes'
import { LuMonitor, LuMoon, LuSun } from 'react-icons/lu'

export function ThemeSelect() {
  const { theme, setTheme } = useTheme()
  const ThemeIcon =
    theme === 'light' ? LuSun : theme === 'dark' ? LuMoon : LuMonitor

  return (
    <ClientOnly fallback={<Skeleton boxSize="10" />}>
      <Menu.Root positioning={{ placement: 'bottom-end' }}>
        <Menu.Trigger asChild>
          <IconButton
            _hover={{ bg: 'whiteAlpha.100' }}
            aria-label="Darstellung"
            color="white"
            variant="ghost"
          >
            <ThemeIcon aria-hidden="true" />
          </IconButton>
        </Menu.Trigger>
        <Portal>
          <Menu.Positioner>
            <Menu.Content>
              <Menu.RadioItemGroup
                css={{
                  '& [role="menuitemradio"][data-type]': {
                    paddingInlineStart: '2',
                  },
                }}
                onValueChange={({ value }) => setTheme(value)}
                value={theme}
              >
                <Menu.RadioItem
                  _checked={{
                    color: 'colorPalette.fg',
                    fontWeight: 'semibold',
                  }}
                  value="light"
                >
                  <LuSun aria-hidden="true" />
                  Hell
                </Menu.RadioItem>
                <Menu.RadioItem
                  _checked={{
                    color: 'colorPalette.fg',
                    fontWeight: 'semibold',
                  }}
                  value="dark"
                >
                  <LuMoon aria-hidden="true" />
                  Dunkel
                </Menu.RadioItem>
                <Menu.RadioItem
                  _checked={{
                    color: 'colorPalette.fg',
                    fontWeight: 'semibold',
                  }}
                  value="system"
                >
                  <LuMonitor aria-hidden="true" />
                  System
                </Menu.RadioItem>
              </Menu.RadioItemGroup>
            </Menu.Content>
          </Menu.Positioner>
        </Portal>
      </Menu.Root>
    </ClientOnly>
  )
}
