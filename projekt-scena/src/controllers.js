import * as THREE from 'three'
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js'
import { STAN_GRY } from './config.js'
import { stan } from './state.js'
import { ograniczPozycjeTrzymanejKuli } from './physics.js'

const KOLOR_DOMYSLNY_LINII = 0x00ffff
const KOLOR_AKTYWNY_LINII = 0xffaa00
const DOMYSLNA_DLUGOSC_LINII = 1.0

/** Promień (w metrach) strefy bezpośredniego chwytu dłonią bez konieczności celowania laserem. */
const ZASIEG_CHWYTU_BLISKIEGO = 0.14

/** Minimalny promień stożka detekcji wokół lasera ułatwiający trafienie w małe obiekty. */
const PROMIEN_TOLERANCJI_PROMIENIA = 0.075

/** Maksymalny zasięg (w metrach) wskazywania kul promieniem kontrolera. */
const MAKS_DYSTANS_PROMIENIA = 1.35

/** Czas (w sekundach) podtrzymania ostatniego celu po zsunięciu się lasera (bufor wejścia). */
const CZAS_PAMIECI_CELU = 0.15

/**
 * Wyzwala pojedynczy impuls wibracji (haptyki) na silniku kontrolera WebXR.
 * @param {THREE.XRTargetRaySpace} kontroler - Obiekt kontrolera WebXR.
 * @param {number} moc - Intensywność wibracji w zakresie [0.0, 1.0].
 * @param {number} czasMs - Czas trwania impulsu w milisekundach.
 */
export function zawibruj(kontroler, moc = 0.4, czasMs = 40) {
  const aktuator = kontroler?.userData.zrodlo?.gamepad?.hapticActuators?.[0]
  if (aktuator) {
    aktuator.pulse(moc, czasMs)
  }
}

/**
 * Inicjalizuje parę kontrolerów WebXR, obsługę przycisków (spust i chwyt),
 * raycasting menu oraz hybrydowy system wskazywania i przenoszenia kul.
 */
export function utworzKontrolery(scena, renderer, kamera, { obiektyKul, obiektyPojemnikow, przyciskiMenu, wrocDoMenu }) {
  const fabrykaModeli = new XRControllerModelFactory()
  const geometriaLinii = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -1)
  ])

  const kontrolery = []

  /**
   * Konfiguruje pojedynczy kontroler o podanym indeksie (0 = lewy/pierwszy, 1 = prawy/drugi)
   * oraz rejestruje jego nasłuchiwacze zdarzeń WebXR.
   */
  function skonfiguruj(indeks) {
    const kontroler = renderer.xr.getController(indeks)
    scena.add(kontroler)

    const chwyt = renderer.xr.getControllerGrip(indeks)
    chwyt.add(fabrykaModeli.createControllerModel(chwyt))
    scena.add(chwyt)

    const materialLinii = new THREE.LineBasicMaterial({ color: KOLOR_DOMYSLNY_LINII })
    const linia = new THREE.Line(geometriaLinii, materialLinii)
    linia.scale.z = DOMYSLNA_DLUGOSC_LINII
    kontroler.add(linia)

    kontroler.userData.linia = linia
    kontroler.userData.wskazywany = null
    kontroler.userData.ostatniWskazywany = null
    kontroler.userData.czasPamieciCelu = 0
    kontroler.userData.wskazywanyPrzycisk = null
    kontroler.userData.trzymany = null
    kontroler.userData.spustWcisniety = false
    kontroler.userData.lokalnePrzesuniecieChwytu = new THREE.Vector3()
    kontroler.userData.poprzedniaPozycja = new THREE.Vector3()
    kontroler.userData.predkoscKontrolera = new THREE.Vector3()

    // Obsługa głównego spustu (Select): klikanie w menu lub powrót z ekranu końcowego
    kontroler.addEventListener('selectstart', () => {
      kontroler.userData.spustWcisniety = true
      materialLinii.color.setHex(KOLOR_AKTYWNY_LINII)

      if (stan.stanGry === STAN_GRY.MENU && kontroler.userData.wskazywanyPrzycisk) {
        zawibruj(kontroler, 0.5, 45)
        kontroler.userData.wskazywanyPrzycisk.userData.akcja()
        return
      }

      if (
        (stan.stanGry === STAN_GRY.WYGRANA || stan.stanGry === STAN_GRY.PRZEGRANA) &&
        kontrolery[0]?.userData.spustWcisniety &&
        kontrolery[1]?.userData.spustWcisniety
      ) {
        wrocDoMenu()
      }
    })

    kontroler.addEventListener('selectend', () => {
      kontroler.userData.spustWcisniety = false
      materialLinii.color.setHex(KOLOR_DOMYSLNY_LINII)
    })

    // Obsługa bocznego przycisku chwytu (Squeeze): podniesienie kuli i przełączenie fizyki na KINEMATIC
    kontroler.addEventListener('squeezestart', () => {
      if (stan.stanGry !== STAN_GRY.GRA || kontroler.userData.trzymany !== null) return

      let obiekt = kontroler.userData.wskazywany
      if (obiekt === null && kontroler.userData.czasPamieciCelu > 0) {
        obiekt = kontroler.userData.ostatniWskazywany
      }

      if (obiekt !== null && obiekt.userData.aktywna && !obiekt.userData.zaliczona) {
        // Przejęcie obiektu, jeśli był trzymany drugą ręką
        const drugi = kontrolery[1 - indeks]
        if (drugi?.userData.trzymany === obiekt) {
          drugi.userData.trzymany = null
        }

        const cialo = obiekt.userData.cialo
        cialo.type = CANNON.Body.KINEMATIC
        cialo.velocity.set(0, 0, 0)
        cialo.angularVelocity.set(0, 0, 0)

        obiekt.userData.naOrbicie = false
        obiekt.userData.czasNaPodlodze = 0
        obiekt.userData.czasWZlymPojemniku = 0
        obiekt.userData.upuszczenieZliczone = false

        // Zapisanie lokalnego przesunięcia kuli względem kontrolera, aby uniknąć przeskoku przy chwycie
        kontroler.updateMatrixWorld(true)
        kontroler.userData.lokalnePrzesuniecieChwytu
          .copy(obiekt.position)
          .applyMatrix4(kontroler.matrixWorld.clone().invert())

        kontroler.userData.trzymany = obiekt
        kontroler.userData.czasPamieciCelu = 0
        zawibruj(kontroler, 0.5, 50)
        obiekt.material.emissive.setHex(0x665500)
      }
    })

    // Zwolnienie chwytu: przywrócenie dynamiki ciała (DYNAMIC) i nadanie pędu dłoni (rzut)
    kontroler.addEventListener('squeezeend', () => {
      const obiekt = kontroler.userData.trzymany
      if (obiekt !== null) {
        kontroler.userData.trzymany = null

        const cialo = obiekt.userData.cialo
        cialo.position.set(obiekt.position.x, obiekt.position.y, obiekt.position.z)
        cialo.type = CANNON.Body.DYNAMIC
        cialo.wakeUp()

        const v = kontroler.userData.predkoscKontrolera
        cialo.velocity.set(v.x, v.y, v.z)

        obiekt.material.emissive.setHex(
          kontroler.userData.wskazywany === obiekt ? 0x333333 : 0x000000
        )
        zawibruj(kontroler, 0.2, 25)
      }
    })

    kontroler.addEventListener('connected', (zdarzenie) => {
      kontroler.userData.zrodlo = zdarzenie.data
    })

    return kontroler
  }

  kontrolery.push(skonfiguruj(0), skonfiguruj(1))

  const promien = new THREE.Raycaster()
  const macierzObrotu = new THREE.Matrix4()
  const roboczyWektorSwiata = new THREE.Vector3()
  const roboczyKwaternionSwiata = new THREE.Quaternion()
  const pomocniczyWektorDoKuli = new THREE.Vector3()
  const myszNDC = new THREE.Vector2()

  // Obsługa kliknięć myszą w menu 3D podczas podglądu desktopowego (bez gogli VR)
  window.addEventListener('pointerdown', (e) => {
    if (stan.stanGry !== STAN_GRY.MENU || renderer.xr.isPresenting) return
    myszNDC.x = (e.clientX / window.innerWidth) * 2 - 1
    myszNDC.y = -(e.clientY / window.innerHeight) * 2 + 1
    promien.setFromCamera(myszNDC, kamera)
    const trafienia = promien.intersectObjects(przyciskiMenu, false)
    if (trafienia.length > 0) {
      trafienia[0].object.userData.akcja()
    }
  })

  /**
   * Wyznacza liniową prędkość chwilową każdego kontrolera na podstawie różnicy pozycji między klatkami
   * oraz aktualizuje licznik bufora pamięci celu.
   */
  function aktualizujPredkosci(dt) {
    kontrolery.forEach((kontroler) => {
      kontroler.getWorldPosition(roboczyWektorSwiata)
      if (dt > 0) {
        kontroler.userData.predkoscKontrolera
          .subVectors(roboczyWektorSwiata, kontroler.userData.poprzedniaPozycja)
          .divideScalar(dt)
      }
      kontroler.userData.poprzedniaPozycja.copy(roboczyWektorSwiata)

      if (kontroler.userData.czasPamieciCelu > 0) {
        kontroler.userData.czasPamieciCelu = Math.max(0, kontroler.userData.czasPamieciCelu - dt)
      }
    })
  }

  /**
   * Synchronizuje pozycję i orientację aktualnie trzymanych kul z ruchem kontrolerów,
   * z uwzględnieniem ograniczeń kolizyjnych ze stołem, pojemnikami i pozostałymi kulami.
   */
  function aktualizujTrzymaneObiekty() {
    const aktywneKule = obiektyKul.filter((k) => k.userData.aktywna)

    kontrolery.forEach((kontroler) => {
      const trzymany = kontroler.userData.trzymany
      if (trzymany !== null) {
        kontroler.updateMatrixWorld(true)
        roboczyWektorSwiata
          .copy(kontroler.userData.lokalnePrzesuniecieChwytu)
          .applyMatrix4(kontroler.matrixWorld)

        ograniczPozycjeTrzymanejKuli(trzymany, roboczyWektorSwiata, obiektyPojemnikow, aktywneKule)

        trzymany.position.copy(roboczyWektorSwiata)
        kontroler.getWorldQuaternion(roboczyKwaternionSwiata)
        trzymany.quaternion.copy(roboczyKwaternionSwiata)

        const cialo = trzymany.userData.cialo
        cialo.position.set(roboczyWektorSwiata.x, roboczyWektorSwiata.y, roboczyWektorSwiata.z)
        cialo.quaternion.set(
          roboczyKwaternionSwiata.x,
          roboczyKwaternionSwiata.y,
          roboczyKwaternionSwiata.z,
          roboczyKwaternionSwiata.w
        )
      }
    })
  }

  /**
   * Dwuetapowo wyznacza najlepszą kulę do chwycenia:
   * 1. Sprawdza sferę bliskiego zasięgu wokół samej dłoni (chwyt bezpośredni).
   * 2. Oblicza odległość prostopadłą środków kul od osi promienia (detekcja stożkowa).
   */
  function znajdzNajlepszaKuleDlaKontrolera(kontroler, dostepneKule) {
    macierzObrotu.identity().extractRotation(kontroler.matrixWorld)
    const poczatek = promien.ray.origin.setFromMatrixPosition(kontroler.matrixWorld)
    const kierunek = promien.ray.direction.set(0, 0, -1).applyMatrix4(macierzObrotu).normalize()

    // Etap 1: Detekcja zbliżeniowa wokół dłoni
    let najblizszaWDloni = null
    let minDystansDloni = Infinity

    for (const kula of dostepneKule) {
      const dystansOdDloni = poczatek.distanceTo(kula.position)
      const progChwytu = ZASIEG_CHWYTU_BLISKIEGO + kula.userData.promien
      if (dystansOdDloni <= progChwytu && dystansOdDloni < minDystansDloni) {
        minDystansDloni = dystansOdDloni
        najblizszaWDloni = kula
      }
    }

    if (najblizszaWDloni !== null) {
      return { kula: najblizszaWDloni, dystans: minDystansDloni }
    }

    // Etap 2: Rzutowanie wektora do kuli na oś promienia i ocena odchylenia kątowo-odległościowego
    let najlepszaZPromienia = null
    let najlepszyWynik = Infinity
    let dystansDoNajlepszej = DOMYSLNA_DLUGOSC_LINII

    for (const kula of dostepneKule) {
      pomocniczyWektorDoKuli.subVectors(kula.position, poczatek)
      const rzutWzdluzPromienia = pomocniczyWektorDoKuli.dot(kierunek)

      if (rzutWzdluzPromienia < 0 || rzutWzdluzPromienia > MAKS_DYSTANS_PROMIENIA) continue

      const odchylenieOdOsiSq = Math.max(
        0,
        pomocniczyWektorDoKuli.lengthSq() - rzutWzdluzPromienia * rzutWzdluzPromienia
      )
      const odchylenieOdOsi = Math.sqrt(odchylenieOdOsiSq)
      const efektywnyPromien = Math.max(kula.userData.promien, PROMIEN_TOLERANCJI_PROMIENIA)

      if (odchylenieOdOsi <= efektywnyPromien) {
        const wynik = odchylenieOdOsi * 4.0 + rzutWzdluzPromienia * 0.25
        if (wynik < najlepszyWynik) {
          najlepszyWynik = wynik
          najlepszaZPromienia = kula
          dystansDoNajlepszej = rzutWzdluzPromienia
        }
      }
    }

    if (najlepszaZPromienia !== null) {
      return { kula: najlepszaZPromienia, dystans: dystansDoNajlepszej }
    }

    return { kula: null, dystans: DOMYSLNA_DLUGOSC_LINII }
  }

  /**
   * Aktualizuje w każdej klatce długość i widoczność promieni laserowych,
   * podświetlenie (emissive) wskazywanych kul oraz stan najazdu na przyciski menu.
   */
  function aktualizujWskazywanie() {
    kontrolery.forEach((kontroler, idx) => {
      const drugiKontroler = kontrolery[1 - idx]

      if (stan.stanGry === STAN_GRY.WYGRANA || stan.stanGry === STAN_GRY.PRZEGRANA) {
        kontroler.userData.linia.visible = false
        return
      }

      if (stan.stanGry === STAN_GRY.MENU) {
        kontroler.userData.linia.visible = true
        macierzObrotu.identity().extractRotation(kontroler.matrixWorld)
        promien.ray.origin.setFromMatrixPosition(kontroler.matrixWorld)
        promien.ray.direction.set(0, 0, -1).applyMatrix4(macierzObrotu)

        const trafieniaMenu = promien.intersectObjects(przyciskiMenu, false)
        kontroler.userData.wskazywanyPrzycisk =
          trafieniaMenu.length > 0 ? trafieniaMenu[0].object : null
        kontroler.userData.linia.scale.z =
          trafieniaMenu.length > 0 ? trafieniaMenu[0].distance : 1.5

        przyciskiMenu.forEach((btn) => {
          const najechany =
            kontrolery[0].userData.wskazywanyPrzycisk === btn ||
            kontrolery[1].userData.wskazywanyPrzycisk === btn
          if (btn.userData.najechany !== najechany) {
            btn.userData.najechany = najechany
            btn.userData.rysuj(najechany)
          }
        })
        return
      }

      if (kontroler.userData.trzymany !== null) {
        kontroler.userData.linia.visible = false
        return
      }
      kontroler.userData.linia.visible = true

      const dostepneKule = obiektyKul.filter((k) => k.userData.aktywna && !k.userData.zaliczona)
      const wynikWskazania = znajdzNajlepszaKuleDlaKontrolera(kontroler, dostepneKule)
      const nowyWskazywany = wynikWskazania.kula
      const poprzedniWskazywany = kontroler.userData.wskazywany

      if (nowyWskazywany !== null) {
        kontroler.userData.ostatniWskazywany = nowyWskazywany
        kontroler.userData.czasPamieciCelu = CZAS_PAMIECI_CELU
      }

      if (poprzedniWskazywany !== nowyWskazywany) {
        if (
          poprzedniWskazywany !== null &&
          drugiKontroler.userData.wskazywany !== poprzedniWskazywany &&
          drugiKontroler.userData.trzymany !== poprzedniWskazywany &&
          poprzedniWskazywany.userData.czasWZlymPojemniku === 0
        ) {
          poprzedniWskazywany.material.emissive.setHex(
            poprzedniWskazywany.userData.zaliczona ? 0x114411 : 0x000000
          )
        }

        if (
          nowyWskazywany !== null &&
          drugiKontroler.userData.trzymany !== nowyWskazywany &&
          nowyWskazywany.userData.czasWZlymPojemniku === 0
        ) {
          nowyWskazywany.material.emissive.setHex(0x333333)
        }

        kontroler.userData.wskazywany = nowyWskazywany
      }

      kontroler.userData.linia.scale.z = wynikWskazania.dystans
    })
  }

  return {
    kontroler0: kontrolery[0],
    kontroler1: kontrolery[1],
    aktualizujPredkosci,
    aktualizujTrzymaneObiekty,
    aktualizujWskazywanie
  }
}