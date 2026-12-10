import { Spinner } from '@/components/ui/spinner'

/** Admin route changes: a small ring in the content area (the sidebar stays put). */
export default function Loading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner size="lg" label="Loading" />
    </div>
  )
}
