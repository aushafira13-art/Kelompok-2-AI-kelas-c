import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Scroll ke atas setiap kali pathname berubah, kecuali ada hash di URL.
 */
export default function ScrollToTop() {
  const location = useLocation()

  useEffect(() => {
    const [hash] = location.hash.split('?')
    if (hash === '') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [location.pathname, location.hash])

  return null
}
