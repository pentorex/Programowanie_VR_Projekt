import * as THREE from 'three'

/** Liczba segmentów historii pozycji składających się na pojedynczą smugę za kulą. */
const DLUGOSC_SMUGI = 14

/** Stały rozmiar bufora cząsteczek (ring buffer) zapobiegający alokacjom pamięci w trakcie gry. */
const MAKS_CZASTECZEK = 160

/**
 * Tworzy i zarządza systemem efektów wizualnych w oparciu o prealokowane bufory GPU:
 * - dynamiczne smugi (trails) rysowane za kulami na orbicie i w szybkim locie,
 * - system cząsteczek (particle emitter) wyzwalany przy trafieniach oraz błędach sortowania.
 *
 * @param {THREE.Scene} scena - Główna scena Three.js.
 * @param {THREE.Mesh[]} obiektyKul - Tablica obiektów kul śledzonych przez system smug.
 */
export function utworzSystemEfektow(scena, obiektyKul) {
  // Inicjalizacja buforów geometrii linii dla każdej kuli z osobna
  const smugi = obiektyKul.map((kula) => {
    const pozycje = new Float32Array(DLUGOSC_SMUGI * 3)
    const kolory = new Float32Array(DLUGOSC_SMUGI * 3)
    const kolorBazowy = kula.material.color

    for (let i = 0; i < DLUGOSC_SMUGI; i++) {
      pozycje[i * 3] = kula.position.x
      pozycje[i * 3 + 1] = kula.position.y
      pozycje[i * 3 + 2] = kula.position.z

      // Nieliniowy spadek jasności wierzchołków od głowy smugi ku jej końcowi
      const wsp = Math.pow(1 - i / (DLUGOSC_SMUGI - 1), 1.6)
      kolory[i * 3] = kolorBazowy.r * wsp
      kolory[i * 3 + 1] = kolorBazowy.g * wsp
      kolory[i * 3 + 2] = kolorBazowy.b * wsp
    }

    const geometria = new THREE.BufferGeometry()
    geometria.setAttribute('position', new THREE.BufferAttribute(pozycje, 3))
    geometria.setAttribute('color', new THREE.BufferAttribute(kolory, 3))

    const material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })

    const linia = new THREE.Line(geometria, material)
    linia.frustumCulled = false
    linia.visible = false
    scena.add(linia)

    return { kula, linia, pozycje, zainicjowana: false }
  })

  /**
   * Ukrywa wszystkie smugi i zeruje ich historię pozycji (np. przy starcie lub resecie rundy).
   */
  function zresetujSmugi() {
    smugi.forEach((s) => {
      s.zainicjowana = false
      s.linia.visible = false
    })
  }

  /**
   * Aktualizuje bufor pozycji wierzchołków smug dla kul poruszających się po orbicie
   * lub lecących powyżej progu prędkości liniowej.
   */
  function aktualizujSmugi(czyGraAktywna) {
    smugi.forEach((s) => {
      const kula = s.kula
      if (!czyGraAktywna || !kula.userData.aktywna || kula.userData.zaliczona) {
        s.linia.visible = false
        s.zainicjowana = false
        return
      }

      const predkoscSq = kula.userData.cialo.velocity.lengthSquared()
      const powinnaRysowac = kula.userData.naOrbicie || predkoscSq > 0.35

      if (!powinnaRysowac) {
        s.linia.visible = false
        s.zainicjowana = false
        return
      }

      const pos = kula.position
      if (!s.zainicjowana) {
        for (let i = 0; i < DLUGOSC_SMUGI; i++) {
          s.pozycje[i * 3] = pos.x
          s.pozycje[i * 3 + 1] = pos.y
          s.pozycje[i * 3 + 2] = pos.z
        }
        s.zainicjowana = true
      } else {
        // Przesunięcie bufora historii pozycji o jedną próbkę wstecz
        for (let i = DLUGOSC_SMUGI - 1; i > 0; i--) {
          s.pozycje[i * 3] = s.pozycje[(i - 1) * 3]
          s.pozycje[i * 3 + 1] = s.pozycje[(i - 1) * 3 + 1]
          s.pozycje[i * 3 + 2] = s.pozycje[(i - 1) * 3 + 2]
        }
        s.pozycje[0] = pos.x
        s.pozycje[1] = pos.y
        s.pozycje[2] = pos.z
      }

      s.linia.geometry.attributes.position.needsUpdate = true
      s.linia.visible = true
    })
  }

  // Konfiguracja pojedynczego obiektu THREE.Points obsługującego wszystkie rozbłyski w jednym draw callu
  const pozycjeCzasteczek = new Float32Array(MAKS_CZASTECZEK * 3)
  const koloryCzasteczek = new Float32Array(MAKS_CZASTECZEK * 3)
  const daneCzasteczek = Array.from({ length: MAKS_CZASTECZEK }, () => ({
    aktywna: false,
    vx: 0,
    vy: 0,
    vz: 0,
    czasZycia: 0,
    maksCzasZycia: 0.7,
    r: 1,
    g: 1,
    b: 1
  }))

  for (let i = 0; i < MAKS_CZASTECZEK; i++) {
    pozycjeCzasteczek[i * 3 + 1] = -50
  }

  const geomCzasteczek = new THREE.BufferGeometry()
  geomCzasteczek.setAttribute('position', new THREE.BufferAttribute(pozycjeCzasteczek, 3))
  geomCzasteczek.setAttribute('color', new THREE.BufferAttribute(koloryCzasteczek, 3))

  const matCzasteczek = new THREE.PointsMaterial({
    size: 0.024,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })

  const chmuraCzasteczek = new THREE.Points(geomCzasteczek, matCzasteczek)
  chmuraCzasteczek.frustumCulled = false
  scena.add(chmuraCzasteczek)

  let wskaznikPuli = 0
  const roboczyKolor = new THREE.Color()

  /**
   * Emituje fontannę cząsteczek w zadanym punkcie przestrzeni przy użyciu bufora cyklicznego.
   * @param {THREE.Vector3} pozycja - Punkt emisji cząsteczek w przestrzeni świata.
   * @param {number} kolorHex - Kolor cząsteczek w formacie szesnastkowym.
   * @param {number} ilosc - Liczba cząsteczek do aktywowania w ramach jednego rozbłysku.
   */
  function wyzwolRozblyskCzasteczek(pozycja, kolorHex = 0x88ff88, ilosc = 28) {
    roboczyKolor.setHex(kolorHex)

    for (let n = 0; n < ilosc; n++) {
      const idx = wskaznikPuli
      wskaznikPuli = (wskaznikPuli + 1) % MAKS_CZASTECZEK

      const c = daneCzasteczek[idx]
      const kat = Math.random() * Math.PI * 2
      const predkoscPozioma = 0.25 + Math.random() * 0.75

      c.aktywna = true
      c.vx = Math.cos(kat) * predkoscPozioma
      c.vy = 0.65 + Math.random() * 1.15
      c.vz = Math.sin(kat) * predkoscPozioma
      c.czasZycia = 0
      c.maksCzasZycia = 0.45 + Math.random() * 0.35
      c.r = roboczyKolor.r
      c.g = roboczyKolor.g
      c.b = roboczyKolor.b

      pozycjeCzasteczek[idx * 3] = pozycja.x + (Math.random() - 0.5) * 0.04
      pozycjeCzasteczek[idx * 3 + 1] = pozycja.y + 0.03
      pozycjeCzasteczek[idx * 3 + 2] = pozycja.z + (Math.random() - 0.5) * 0.04

      koloryCzasteczek[idx * 3] = c.r
      koloryCzasteczek[idx * 3 + 1] = c.g
      koloryCzasteczek[idx * 3 + 2] = c.b
    }

    geomCzasteczek.attributes.position.needsUpdate = true
    geomCzasteczek.attributes.color.needsUpdate = true
  }

  /**
   * Całkuje ruch aktywnych cząsteczek (z uproszczonym przyspieszeniem grawitacyjnym)
   * oraz wygasza ich jasność wraz z upływem czasu życia.
   */
  function aktualizujCzasteczki(dt) {
    let wymaganaAktualizacja = false

    for (let i = 0; i < MAKS_CZASTECZEK; i++) {
      const c = daneCzasteczek[i]
      if (!c.aktywna) continue

      wymaganaAktualizacja = true
      c.czasZycia += dt

      if (c.czasZycia >= c.maksCzasZycia) {
        c.aktywna = false
        pozycjeCzasteczek[i * 3 + 1] = -50
        koloryCzasteczek[i * 3] = 0
        koloryCzasteczek[i * 3 + 1] = 0
        koloryCzasteczek[i * 3 + 2] = 0
        continue
      }

      c.vy -= 2.8 * dt
      pozycjeCzasteczek[i * 3] += c.vx * dt
      pozycjeCzasteczek[i * 3 + 1] += c.vy * dt
      pozycjeCzasteczek[i * 3 + 2] += c.vz * dt

      const zanik = 1 - c.czasZycia / c.maksCzasZycia
      koloryCzasteczek[i * 3] = c.r * zanik
      koloryCzasteczek[i * 3 + 1] = c.g * zanik
      koloryCzasteczek[i * 3 + 2] = c.b * zanik
    }

    if (wymaganaAktualizacja) {
      geomCzasteczek.attributes.position.needsUpdate = true
      geomCzasteczek.attributes.color.needsUpdate = true
    }
  }

  return {
    zresetujSmugi,
    wyzwolRozblyskCzasteczek,
    aktualizuj(dt, czyGraAktywna) {
      aktualizujSmugi(czyGraAktywna)
      aktualizujCzasteczki(dt)
    }
  }
}