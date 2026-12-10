import { LoaderCircle } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { HomeScreen } from '../screens/home/HomeScreen.tsx'
import { useRoute } from './routes.ts'

// The workspace pulls in MediaPipe, so it loads only when it is opened.
const Workspace = lazy(() => import('../screens/workspace/Workspace.tsx'))

function Loading() {
  return (
    <div className="screen-loading" role="status">
      <LoaderCircle className="spin" size={28} aria-hidden="true" />
      <span>Loading the workspace…</span>
    </div>
  )
}

export function App() {
  const route = useRoute()
  if (route === 'workspace') {
    return (
      <Suspense fallback={<Loading />}>
        <Workspace />
      </Suspense>
    )
  }
  return <HomeScreen />
}
