import { LoaderCircle } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { HomeScreen } from '../screens/home/HomeScreen.tsx'
import { useRoute } from './routes.ts'
import { useAppUpdates } from './useAppUpdates.ts'

// The workspace pulls in MediaPipe, so it loads only when it is opened. The
// gallery loads on its own too.
const Workspace = lazy(() => import('../screens/workspace/Workspace.tsx'))
const Gallery = lazy(() => import('../screens/gallery/GalleryScreen.tsx'))

function Loading({ what }: { what: string }) {
  return (
    <div className="screen-loading" role="status">
      <LoaderCircle className="spin" size={28} aria-hidden="true" />
      <span>Loading the {what}…</span>
    </div>
  )
}

export function App() {
  const route = useRoute()
  useAppUpdates()
  if (route === 'workspace') {
    return (
      <Suspense fallback={<Loading what="workspace" />}>
        <Workspace />
      </Suspense>
    )
  }
  if (route === 'gallery') {
    return (
      <Suspense fallback={<Loading what="gallery" />}>
        <Gallery />
      </Suspense>
    )
  }
  return <HomeScreen />
}
