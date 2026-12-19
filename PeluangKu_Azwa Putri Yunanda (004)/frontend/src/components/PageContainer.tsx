import React from 'react'

export default function PageContainer({ children, mb = 'mb-10' }: { children: React.ReactNode; mb?: string }) {
  return (
    <div className={`mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 md:px-8 md:py-14 ${mb}`}>
      {children}
    </div>
  )
}