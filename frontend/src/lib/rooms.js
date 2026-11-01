export const SAUNA_ROOMS = [
  'Steam Room - Male',
  'Steam Room - Female',
]

export const MASSAGE_ROOMS = [
  'Massage Room - Male',
  'Massage Room - Female',
]

export const SESSION_SERVICES = [
  { value: 'sauna', label: 'Sauna session' },
  { value: 'massage', label: 'Massage session' },
  { value: 'full_package', label: 'Full package (includes both massage and sauna sessions)' },
]

export const BOOKABLE_ROOMS = [...SAUNA_ROOMS, ...MASSAGE_ROOMS]