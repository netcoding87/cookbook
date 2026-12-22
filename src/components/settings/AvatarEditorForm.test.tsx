// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { queryToasts, renderPage } from '@/test/render'
import { AvatarEditorForm } from './AvatarEditorForm'

vi.mock('react-avatar-editor', async () => {
  const { useEffect } = await import('react')
  return {
    default: ({
      onImageReady,
      onRequestScaleChange,
      rotate,
    }: {
      onImageReady: () => void
      onRequestScaleChange: (value: number) => void
      rotate: number
    }) => {
      useEffect(() => onImageReady(), [])
      return (
        <div data-rotation={rotate} data-testid="avatar-preview">
          Avatar preview
          <button onClick={() => onRequestScaleChange(1.5)}>
            Zoom gesture
          </button>
        </div>
      )
    },
    useAvatarEditor: () => ({
      ref: { current: null },
      getImageScaledToCanvas: () => ({
        toBlob: (callback: (blob: Blob) => void) =>
          callback(new Blob(['crop'], { type: 'image/png' })),
      }),
    }),
  }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

async function renderForm(onSave = vi.fn().mockResolvedValue(undefined)) {
  const onOpen = vi.fn()
  await renderPage(
    <AvatarEditorForm disabled={false} onOpen={onOpen} onSave={onSave} />,
  )
  return { onOpen, onSave }
}

function fileInput() {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')
  if (!input) throw new Error('File input not found')
  return input
}

describe('AvatarEditorForm', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])(
    'accepts %s and saves the cropped image',
    async (type) => {
      const { onOpen, onSave } = await renderForm()
      const user = userEvent.setup()
      await user.click(screen.getByRole('button', { name: 'Bearbeiten' }))
      await user.upload(fileInput(), new File(['image'], 'avatar', { type }))
      expect(screen.getByText('Avatar preview')).toBeVisible()
      expect(await screen.findByRole('slider', { name: 'Zoom' })).toBeVisible()
      expect(
        await screen.findByRole('slider', { name: 'Drehung' }),
      ).toBeVisible()
      await user.click(screen.getByRole('button', { name: 'Avatar speichern' }))
      expect(onSave).toHaveBeenCalledOnce()
      expect(onSave.mock.calls[0][0]).toBeInstanceOf(Blob)
      expect(onOpen).toHaveBeenCalledOnce()
      expect(
        await screen.findByText('Dein Avatar wurde gespeichert.'),
      ).toBeVisible()
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      )
    },
  )

  it('rejects unsupported and oversized files without saving', async () => {
    const { onSave } = await renderForm()
    const user = userEvent.setup({ applyAccept: false })
    await user.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    const input = fileInput()
    await user.upload(
      input,
      new File(['x'], 'avatar.heic', { type: 'image/heic' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('JPEG')
    await user.upload(
      input,
      new File([new Uint8Array(10_000_001)], 'large.png', {
        type: 'image/png',
      }),
    )
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('10 MB'),
    )
    expect(onSave).not.toHaveBeenCalled()
  })

  it('accepts a dropped image and reports invalid dropped files', async () => {
    await renderForm()
    await userEvent.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    const dropzone = screen.getByRole('button', {
      name: 'Avatarbild auswählen',
    })
    const drop = (file: File) => {
      const dataTransfer = {
        types: ['Files'],
        items: [
          {
            kind: 'file',
            getAsFile: () => file,
            webkitGetAsEntry: () => ({ isFile: true, isDirectory: false }),
          },
        ],
      }
      fireEvent.dragOver(dropzone, { dataTransfer })
      fireEvent.drop(dropzone, { dataTransfer })
    }
    drop(new File(['x'], 'image.heic', { type: 'image/heic' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('JPEG')
    drop(new File(['image'], 'avatar.png', { type: 'image/png' }))
    expect(await screen.findByText('Avatar preview')).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('cancels editing without saving', async () => {
    const { onSave } = await renderForm()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    await user.upload(
      fileInput(),
      new File(['image'], 'avatar.png', { type: 'image/png' }),
    )
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByText('Avatar preview')).not.toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    expect(screen.queryByText('Avatar preview')).not.toBeInTheDocument()
  })

  it('updates zoom when the editor requests a touch or keyboard scale change', async () => {
    await renderForm()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    await user.upload(
      fileInput(),
      new File(['image'], 'avatar.png', { type: 'image/png' }),
    )
    await user.click(screen.getByRole('button', { name: 'Zoom gesture' }))
    expect(screen.getByRole('slider', { name: 'Zoom' })).toHaveAttribute(
      'aria-valuenow',
      '1.5',
    )
  })

  it('rotates the preview with the keyboard and resets for a new image', async () => {
    await renderForm()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    await user.upload(
      fileInput(),
      new File(['image'], 'first.png', { type: 'image/png' }),
    )
    const rotation = screen.getByRole('slider', { name: 'Drehung' })
    rotation.focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByTestId('avatar-preview')).toHaveAttribute(
      'data-rotation',
      '1',
    )
    await user.upload(
      fileInput(),
      new File(['image'], 'second.png', { type: 'image/png' }),
    )
    await waitFor(() =>
      expect(screen.getByTestId('avatar-preview')).toHaveAttribute(
        'data-rotation',
        '0',
      ),
    )
  })

  it('reports a save failure and keeps the editor open', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('offline'))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await renderForm(onSave)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    await user.upload(
      fileInput(),
      new File(['image'], 'avatar.png', { type: 'image/png' }),
    )
    await user.click(screen.getByRole('button', { name: 'Avatar speichern' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'nicht gespeichert',
    )
    expect(queryToasts()).toEqual([])
    expect(screen.getByText('Avatar preview')).toBeVisible()
    expect(log).toHaveBeenCalledOnce()
  })

  it('prevents closing the dialog while a save is in progress', async () => {
    let finishSave: () => void = () => {}
    const onSave = vi.fn(
      () => new Promise<void>((resolve) => (finishSave = resolve)),
    )
    await renderForm(onSave)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    await user.upload(
      fileInput(),
      new File(['image'], 'avatar.png', { type: 'image/png' }),
    )
    await user.click(screen.getByRole('button', { name: 'Avatar speichern' }))
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Dialog schließen' }),
    ).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeVisible()
    finishSave()
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  })
})
