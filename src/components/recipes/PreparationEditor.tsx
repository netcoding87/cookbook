import { Suspense, lazy, useCallback, useEffect, useMemo, useRef } from 'react'
import { Box, Field, Skeleton, VisuallyHidden } from '@chakra-ui/react'
import { useColorMode } from '@/components/ui/color-mode'
import type { JoditEditorProps } from 'jodit-react'

const JoditEditor = lazy(() => import('jodit-react'))

type JoditInstance = Parameters<NonNullable<JoditEditorProps['editorRef']>>[0]

export function PreparationEditor({
  value,
  onChange,
  disabled,
}: {
  value: string
  onChange: (value: string) => void
  disabled: boolean
}) {
  const { colorMode } = useColorMode()
  const editor = useRef<JoditInstance | null>(null)
  const readOnly = useRef(disabled)
  const config = useMemo(
    () => ({
      buttons: ['bold', 'italic', 'underline', 'ul', 'ol'],
      enter: 'p' as const,
      language: 'de',
      minHeight: 240,
      placeholder: 'Zubereitung',
      theme: colorMode,
      showCharsCounter: false,
      showWordsCounter: false,
      showXPathInStatusbar: false,
      toolbarAdaptive: false,
      toolbarButtonSize: 'large' as const,
      width: '100%',
    }),
    [colorMode],
  )
  const setEditor = useCallback((instance: JoditInstance) => {
    editor.current = instance
    instance.setReadOnly(readOnly.current)
    instance.editor.setAttribute('aria-label', 'Zubereitung')
    instance.editor.setAttribute('aria-multiline', 'true')
    instance.editor.setAttribute('role', 'textbox')
  }, [])

  useEffect(() => {
    readOnly.current = disabled
    editor.current?.setReadOnly(disabled)
  }, [disabled])

  return (
    <Field.Root>
      <Field.Label>Zubereitung</Field.Label>
      <Box
        css={{
          '& .jodit-react-container, & .jodit-container': { width: '100%' },
          '& .jodit_theme_dark': {
            '--jd-dark-background-color': 'var(--chakra-colors-bg-panel)',
            '--jd-dark-background-darknes': 'var(--chakra-colors-bg-panel)',
            '--jd-dark-toolbar-color': 'var(--chakra-colors-gray-800)',
            '--jd-color-border': 'var(--chakra-colors-border)',
            '--jd-dark-text-color': 'var(--chakra-colors-fg)',
          },
          '& .jodit-wysiwyg ol': {
            listStyleType: 'decimal',
            paddingInlineStart: '1.5em',
          },
          '& .jodit-wysiwyg ul': {
            listStyleType: 'disc',
            paddingInlineStart: '1.5em',
          },
        }}
        w="full"
      >
        <Suspense
          fallback={
            <Box role="status">
              <VisuallyHidden>Zubereitungseditor wird geladen …</VisuallyHidden>
              {/* Jodit's minimum height of 240px includes its toolbar. */}
              <Skeleton aria-hidden="true" h="60" rounded="md" w="full" />
            </Box>
          }
        >
          <JoditEditor
            config={config}
            editorRef={setEditor}
            onChange={onChange}
            value={value}
          />
        </Suspense>
      </Box>
    </Field.Root>
  )
}
