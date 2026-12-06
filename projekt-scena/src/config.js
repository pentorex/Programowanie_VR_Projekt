import * as THREE from 'three'

/**
 * Stany cyklu życia rozgrywki (maszyna stanów aplikacji).
 */
export const STAN_GRY = {
  MENU: 'MENU',
  GRA: 'GRA',
  WYGRANA: 'WYGRANA',
  PRZEGRANA: 'PRZEGRANA'
}

/**
 * Identyfikatory dostępnych poziomów trudności.
 */
export const POZIOM_TRUDNOSCI = {
  LATWY: 'latwy',
  TRUDNY: 'trudny'
}

/**
 * Parametry rozgrywki przypisane do każdego poziomu trudności.
 * @property {string} nazwa - Etykieta wyświetlana w interfejsie użytkownika.
 * @property {number} liczbaKul - Liczba aktywnych kul losowanych z puli w danej rundzie.
 * @property {number|null} limitCzasu - Limit czasu w sekundach (null oznacza stoper rosnący bez limitu).
 */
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

/**
 * Stany maszyny stanów autonomicznego drona patrolującego pojemniki.
 */
export const STAN_DRONA = {
  PATROL: 'PATROL',
  SKANOWANIE: 'SKANOWANIE',
  ZMIANA_CELU: 'ZMIANA_CELU'
}

/** Maksymalna dopuszczalna liczba błędów przed przegraną. */
export const MAX_BLEDOW = 3

/** Klucz używany do zapisu i odczytu rekordów w przeglądarkowym localStorage. */
export const KLUCZ_REKORDU = 'vr_sortowanie_kul_rekordy_v2'

/** Czas (w sekundach) przebywania kuli w niewłaściwym pojemniku przed jej odrzuceniem na start. */
export const CZAS_POWROTU_ZE_ZLEGO_POJEMNIKA = 1.5

/** Kara czasowa (w sekundach) doliczana lub odejmowana za błędne dopasowanie kuli. */
export const KARA_CZASOWA_ZA_BLAD = 5.0

/** Czas (w sekundach) leżenia upuszczonej kuli na podłodze przed automatycznym powrotem. */
export const CZAS_POWROTU_Z_PODLOGI = 5.0

/** Wymiary oraz środek geometryczny blatu stołu w metrach (układ współrzędnych świata). */
export const STOL_WYMIARY = { szer: 1.4, wys: 0.8, gleb: 0.65 }
export const STOL_POZYCJA = new THREE.Vector3(0, 0.4, -0.55)

/**
 * Konfiguracja czterech pojemników docelowych (2 kolory × 2 rozmiary).
 * Współrzędna `x` określa rozmieszczenie pojemników wzdłuż krawędzi stołu.
 */
export const DEFINICJE_POJEMNIKOW = [
  { wymiar: [0.28, 0.18, 0.28], kolorHex: 0xee4444, x: -0.46, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { wymiar: [0.12, 0.10, 0.12], kolorHex: 0xee4444, x: -0.17, kolorNazwa: 'czerwony', rozmiarNazwa: 'maly' },
  { wymiar: [0.28, 0.18, 0.28], kolorHex: 0x4488ee, x: 0.17, kolorNazwa: 'niebieski', rozmiarNazwa: 'duzy' },
  { wymiar: [0.12, 0.10, 0.12], kolorHex: 0x4488ee, x: 0.46, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' }
]

/**
 * Pula wszystkich 8 obiektów kul tworzonych przy inicjalizacji sceny (object pooling).
 * Zawiera po dwie kule każdego typu: (czerwona | niebieska) × (duża | mała).
 */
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

/**
 * Predefiniowane pozycje startowe (sloty X, Z) na blacie stołu dla poziomu łatwego.
 */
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