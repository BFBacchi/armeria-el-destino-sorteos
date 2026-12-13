export const instant = false

import ReservaContent from './ReservaContent'

export default async function ReservaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ReservaContent id={id} />
}
