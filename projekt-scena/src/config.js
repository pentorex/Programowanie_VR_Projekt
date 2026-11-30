import * as THREE from 'three'

export const STAN_GRY = {
  MENU: 'MENU',
  GRA: 'GRA',
  WYGRANA: 'WYGRANA',
  PRZEGRANA: 'PRZEGRANA'
}

export const STAN_DRONA = {
  PATROL: 'PATROL',
  SKANOWANIE: 'SKANOWANIE',
  ZMIANA_CELU: 'ZMIANA_CELU'
}

export const MAX_BLEDOW = 3
export const KLUCZ_REKORDU = 'vr_sortowanie_kul_rekord_v1'

export const CZAS_POWROTU_ZE_ZLEGO_POJEMNIKA = 3.0
export const CZAS_POWROTU_Z_PODLOGI = 5.0

export const STOL_WYMIARY = { szer: 1.4, wys: 0.8, gleb: 0.65 }
export const STOL_POZYCJA = new THREE.Vector3(0, 0.4, -0.55)

export const DEFINICJE_POJEMNIKOW = [
  { wymiar: [0.28, 0.18, 0.28], kolorHex: 0xee4444, x: -0.46, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { wymiar: [0.12, 0.10, 0.12], kolorHex: 0xee4444, x: -0.17, kolorNazwa: 'czerwony', rozmiarNazwa: 'maly' },
  { wymiar: [0.28, 0.18, 0.28], kolorHex: 0x4488ee, x: 0.17, kolorNazwa: 'niebieski', rozmiarNazwa: 'duzy' },
  { wymiar: [0.12, 0.10, 0.12], kolorHex: 0x4488ee, x: 0.46, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' }
]

export const DEFINICJE_KUL = [
  { srednica: 0.13, kolor: 0xee4444, x: -0.35, masa: 0.25, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { srednica: 0.05, kolor: 0xee4444, x: -0.20, masa: 0.08, kolorNazwa: 'czerwony', rozmiarNazwa: 'maly' },
  { srednica: 0.13, kolor: 0x4488ee, x: -0.05, masa: 0.25, kolorNazwa: 'niebieski', rozmiarNazwa: 'duzy' },
  { srednica: 0.05, kolor: 0x4488ee, x: 0.10, masa: 0.08, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' },
  { srednica: 0.13, kolor: 0xee4444, x: 0.25, masa: 0.25, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { srednica: 0.05, kolor: 0x4488ee, x: 0.40, masa: 0.08, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' }
]