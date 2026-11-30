import * as THREE from 'three'

export const STAN_GRY = {
  MENU: 'MENU',
  GRA: 'GRA',
  WYGRANA: 'WYGRANA',
  PRZEGRANA: 'PRZEGRANA'
}

export const POZIOM_TRUDNOSCI = {
  LATWY: 'latwy',
  TRUDNY: 'trudny'
}

export const KONFIGURACJA_POZIOMOW = {
  [POZIOM_TRUDNOSCI.LATWY]: {
    nazwa: 'ŁATWY',
    liczbaKul: 6,
    limitCzasu: null
  },
  [POZIOM_TRUDNOSCI.TRUDNY]: {
    nazwa: 'TRUDNY',
    liczbaKul: 8,
    limitCzasu: 45.0
  }
}

export const STAN_DRONA = {
  PATROL: 'PATROL',
  SKANOWANIE: 'SKANOWANIE',
  ZMIANA_CELU: 'ZMIANA_CELU'
}

export const MAX_BLEDOW = 3
export const KLUCZ_REKORDU = 'vr_sortowanie_kul_rekordy_v2'

export const CZAS_POWROTU_ZE_ZLEGO_POJEMNIKA = 1.5
export const KARA_CZASOWA_ZA_BLAD = 5.0
export const CZAS_POWROTU_Z_PODLOGI = 5.0

export const STOL_WYMIARY = { szer: 1.4, wys: 0.8, gleb: 0.65 }
export const STOL_POZYCJA = new THREE.Vector3(0, 0.4, -0.55)

export const DEFINICJE_POJEMNIKOW = [
  { wymiar: [0.28, 0.18, 0.28], kolorHex: 0xee4444, x: -0.46, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { wymiar: [0.12, 0.10, 0.12], kolorHex: 0xee4444, x: -0.17, kolorNazwa: 'czerwony', rozmiarNazwa: 'maly' },
  { wymiar: [0.28, 0.18, 0.28], kolorHex: 0x4488ee, x: 0.17, kolorNazwa: 'niebieski', rozmiarNazwa: 'duzy' },
  { wymiar: [0.12, 0.10, 0.12], kolorHex: 0x4488ee, x: 0.46, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' }
]

// Pełna pula 8 kul (po 2 każdego rodzaju: czerwona/niebieska x duża/mała)
export const PULA_DEFINICJI_KUL = [
  { srednica: 0.13, kolor: 0xee4444, masa: 0.25, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { srednica: 0.13, kolor: 0xee4444, masa: 0.25, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { srednica: 0.05, kolor: 0xee4444, masa: 0.08, kolorNazwa: 'czerwony', rozmiarNazwa: 'maly' },
  { srednica: 0.05, kolor: 0xee4444, masa: 0.08, kolorNazwa: 'czerwony', rozmiarNazwa: 'maly' },
  { srednica: 0.13, kolor: 0x4488ee, masa: 0.25, kolorNazwa: 'niebieski', rozmiarNazwa: 'duzy' },
  { srednica: 0.13, kolor: 0x4488ee, masa: 0.25, kolorNazwa: 'niebieski', rozmiarNazwa: 'duzy' },
  { srednica: 0.05, kolor: 0x4488ee, masa: 0.08, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' },
  { srednica: 0.05, kolor: 0x4488ee, masa: 0.08, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' }
]

export const SLOTY_STARTOWE_KUL = [
  { x: -0.52, z: -0.44 },
  { x: -0.35, z: -0.33 },
  { x: -0.18, z: -0.44 },
  { x: -0.02, z: -0.33 },
  { x: 0.15, z: -0.44 },
  { x: 0.31, z: -0.33 },
  { x: 0.47, z: -0.44 },
  { x: 0.56, z: -0.32 }
]