import { describe, expect, it } from 'vitest'
import { coverTransform, mapPoint, unmapPoint } from './viewMapping.ts'

const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6)

describe('coverTransform', () => {
  it('fills a view with the same aspect ratio exactly', () => {
    const t = coverTransform({ width: 1280, height: 720 }, { width: 640, height: 360 }, false)
    close(t.drawnWidth, 640)
    close(t.drawnHeight, 360)
    close(t.offsetX, 0)
    close(t.offsetY, 0)
  })

  it('crops the sides when the view is taller than the video', () => {
    // 16:9 video in a 1:1 view: scaled to the view height, sides cropped.
    const t = coverTransform({ width: 1280, height: 720 }, { width: 720, height: 720 }, false)
    close(t.drawnHeight, 720)
    close(t.drawnWidth, 1280)
    close(t.offsetX, -280)
    close(t.offsetY, 0)
  })

  it('crops top and bottom when the view is wider than the video', () => {
    const t = coverTransform({ width: 640, height: 480 }, { width: 1600, height: 900 }, false)
    close(t.drawnWidth, 1600)
    close(t.drawnHeight, 1200)
    close(t.offsetY, -150)
  })

  it('does not divide by zero before the video has a size', () => {
    const t = coverTransform({ width: 0, height: 0 }, { width: 800, height: 600 }, true)
    expect(t).toEqual({ drawnWidth: 800, drawnHeight: 600, offsetX: 0, offsetY: 0, mirrored: true })
  })
})

describe('mapPoint', () => {
  const view = { width: 720, height: 720 }
  const video = { width: 1280, height: 720 }

  it('keeps the frame center at the view center, mirrored or not', () => {
    for (const mirrored of [false, true]) {
      const p = mapPoint(coverTransform(video, view, mirrored), 0.5, 0.5)
      close(p.x, 360)
      close(p.y, 360)
    }
  })

  it('maps corners through the crop', () => {
    const t = coverTransform(video, view, false)
    const topLeft = mapPoint(t, 0, 0)
    close(topLeft.x, -280)
    close(topLeft.y, 0)
    const bottomRight = mapPoint(t, 1, 1)
    close(bottomRight.x, 1000)
    close(bottomRight.y, 720)
  })

  it('flips x around the center when mirrored', () => {
    const plain = mapPoint(coverTransform(video, view, false), 0.25, 0.4)
    const mirrored = mapPoint(coverTransform(video, view, true), 0.25, 0.4)
    close(plain.x + mirrored.x, view.width)
    close(plain.y, mirrored.y)
  })
})

describe('unmapPoint', () => {
  it('reverses mapPoint, mirrored or not', () => {
    for (const mirrored of [false, true]) {
      const t = coverTransform({ width: 1280, height: 720 }, { width: 900, height: 900 }, mirrored)
      const view = mapPoint(t, 0.3, 0.8)
      const back = unmapPoint(t, view.x, view.y)
      close(back.x, 0.3)
      close(back.y, 0.8)
    }
  })
})
