import { beforeEach, describe, expect, it } from 'vitest'
import { showToast, useToast } from './toastStore.ts'

describe('messages', () => {
  beforeEach(() => {
    useToast.setState({ toast: null })
  })

  it('shows one message at a time, the newest', () => {
    showToast('Canvas cleared.')
    showToast('Saved to your gallery.', { action: { label: 'Gallery', icon: 'gallery', href: '#/gallery' } })
    expect(useToast.getState().toast).toMatchObject({
      text: 'Saved to your gallery.',
      tone: 'info',
      persist: false,
      action: { label: 'Gallery', href: '#/gallery' },
    })
  })

  it('dismisses only the message it was asked to', () => {
    showToast('Canvas cleared.')
    const first = useToast.getState().toast?.id ?? -1
    showToast('A new version of DrawAir is ready.', { persist: true })
    useToast.getState().dismiss(first)
    expect(useToast.getState().toast).toMatchObject({ text: 'A new version of DrawAir is ready.', persist: true })
    useToast.getState().dismiss(useToast.getState().toast?.id ?? -1)
    expect(useToast.getState().toast).toBeNull()
  })

  it('marks errors', () => {
    showToast('The drawing could not be saved.', { tone: 'error' })
    expect(useToast.getState().toast?.tone).toBe('error')
  })
})
