export interface Package {
  id: string
  name: string
  price: string
  description: string
  features: string[]
  buttonLabel: string
  buttonHref: string
  planType?: 'lanjutan' | 'perusahaan-basic' | 'perusahaan-boost' | 'gratis'
  isActive?: boolean
  note?: string
}

export const PACKAGES: Package[] = [
  {
    id: 'gratis',
    name: 'Gratis',
    price: 'Rp 0',
    description: 'Gratis untuk fitur dasar',
    features: ['Pencarian dan filter peluang', 'Detail peluang', 'Cocokkan Aku (berbasis aturan)', 'Lapor peluang mencurigakan'],
    buttonLabel: 'Pilih paket Gratis',
    buttonHref: '/cari',
    planType: 'gratis',
    isActive: true,
  },
  {
    id: 'lanjutan',
    name: 'Lanjutan',
    price: 'Rp 49.000/bulan',
    description: 'Pembayaran lewat QRIS',
    features: ['Penjelasan AI pada Cocokkan Aku'],
    buttonLabel: 'Pilih Paket Lanjutan',
    buttonHref: '/checkout?plan=lanjutan',
    planType: 'lanjutan',
    isActive: true,
    note: 'Segera hadir: CV dan simulasi wawancara',
  },
  {
    id: 'perusahaan-basic',
    name: 'Perusahaan Basic',
    price: 'Hubungi kami',
    description: 'Rencana, segera hadir',
    features: ['Segera hadir'],
    buttonLabel: 'Hubungi tim',
    buttonHref: '/hubungi?paket=basic',
    planType: 'perusahaan-basic',
    isActive: true,
    note: 'Segera hadir',
  },
  {
    id: 'perusahaan-boost',
    name: 'Perusahaan Boost',
    price: 'Hubungi kami',
    description: 'Rencana, segera hadir',
    features: ['Segera hadir'],
    buttonLabel: 'Hubungi tim',
    buttonHref: '/hubungi?paket=boost',
    planType: 'perusahaan-boost',
    isActive: true,
    note: 'Segera hadir',
  },
]
